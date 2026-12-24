#!/usr/bin/env python3
"""Collect a TrueNAS snapshot and push it to the monitor Worker."""

import json
import os
import re
import ssl
import subprocess
import time
import urllib.error
import urllib.parse
import urllib.request


TIMEOUT_SECONDS = 20
RETRIES = 3


def request_json(url, token, method="GET", body=None, context=None):
    data = None if body is None else json.dumps(body).encode("utf-8")
    headers = {
        "Authorization": "Bearer " + token,
        "Accept": "application/json",
        "User-Agent": "TrueNAS-Monitor/1.0",
    }
    if data is not None:
        headers["Content-Type"] = "application/json"
    request = urllib.request.Request(url, data=data, headers=headers, method=method)
    for attempt in range(RETRIES):
        try:
            with urllib.request.urlopen(
                request, timeout=TIMEOUT_SECONDS, context=context
            ) as response:
                return json.loads(response.read().decode("utf-8"))
        except urllib.error.HTTPError as error:
            if error.code < 500 and error.code != 429:
                raise
            if attempt == RETRIES - 1:
                raise
        except (urllib.error.URLError, TimeoutError):
            if attempt == RETRIES - 1:
                raise
        time.sleep(2**attempt)
    raise RuntimeError("Request retry loop ended unexpectedly")


def read_cpu_counters():
    try:
        with open("/proc/stat", "r", encoding="ascii") as stat_file:
            fields = stat_file.readline().split()
        if fields and fields[0] == "cpu" and len(fields) >= 5:
            counters = [int(value) for value in fields[1:]]
            return {"kind": "linux", "counters": counters}
    except (OSError, ValueError):
        pass

    try:
        result = subprocess.run(
            ["sysctl", "-n", "kern.cp_time"],
            check=True,
            capture_output=True,
            text=True,
            timeout=5,
        )
        counters = [int(value) for value in result.stdout.split()]
        if len(counters) >= 2:
            return {"kind": "bsd", "counters": counters}
    except (OSError, subprocess.SubprocessError, ValueError):
        pass
    return None


def calculate_cpu_percent(current, previous):
    if not current or not previous or current.get("kind") != previous.get("kind"):
        return None
    old = previous.get("counters", [])
    new = current.get("counters", [])
    if len(old) != len(new):
        return None
    delta = [right - left for left, right in zip(old, new)]
    if any(value < 0 for value in delta):
        return None
    if current["kind"] == "linux":
        if len(delta) < 4:
            return None
        total = sum(delta[:8])
        idle = delta[3] + (delta[4] if len(delta) > 4 else 0)
    else:
        total = sum(delta)
        idle = delta[-1]
    if total <= 0:
        return None
    return max(0.0, min(100.0, (total - idle) * 100.0 / total))


def read_memory_percent(system_info):
    try:
        values = {}
        with open("/proc/meminfo", "r", encoding="ascii") as meminfo:
            for line in meminfo:
                key, raw_value = line.split(":", 1)
                values[key] = int(raw_value.strip().split()[0]) * 1024
        total = values.get("MemTotal", 0)
        available = values.get("MemAvailable", values.get("MemFree", 0))
        if total > 0:
            return max(0.0, min(100.0, (total - available) * 100.0 / total))
    except (OSError, ValueError, IndexError):
        pass

    total = number(system_info.get("physical_memory"))
    used = number(system_info.get("memory_used"))
    if total and used is not None and total > 0:
        return max(0.0, min(100.0, used * 100.0 / total))
    try:
        total = int(
            subprocess.check_output(
                ["sysctl", "-n", "hw.physmem"], text=True, timeout=5
            ).strip()
        )
        page_size = int(
            subprocess.check_output(
                ["sysctl", "-n", "hw.pagesize"], text=True, timeout=5
            ).strip()
        )
        active = int(
            subprocess.check_output(
                ["sysctl", "-n", "vm.stats.vm.v_active_count"], text=True, timeout=5
            ).strip()
        )
        wired = int(
            subprocess.check_output(
                ["sysctl", "-n", "vm.stats.vm.v_wire_count"], text=True, timeout=5
            ).strip()
        )
        cache = int(
            subprocess.check_output(
                ["sysctl", "-n", "vm.stats.vm.v_cache_count"], text=True, timeout=5
            ).strip()
        )
        if total > 0 and page_size > 0:
            return max(
                0.0,
                min(100.0, (active + wired + cache) * page_size * 100.0 / total),
            )
    except (OSError, subprocess.SubprocessError, ValueError):
        pass
    return None


def number(value):
    if isinstance(value, bool):
        return None
    try:
        result = float(value)
        return result if result >= 0 else None
    except (TypeError, ValueError):
        return None


def system_load(system_info):
    try:
        return max(0.0, float(os.getloadavg()[0]))
    except (AttributeError, OSError):
        return number(system_info.get("loadavg"))


def system_uptime(system_info):
    try:
        with open("/proc/uptime", "r", encoding="ascii") as uptime_file:
            return number(uptime_file.read().split()[0])
    except (OSError, ValueError, IndexError):
        uptime = number(system_info.get("uptime_seconds"))
        if uptime is not None:
            return uptime
    try:
        result = subprocess.check_output(
            ["sysctl", "-n", "kern.boottime"], text=True, timeout=5
        )
        match = re.search(r"\bsec\s*=\s*(\d+)", result)
        if match:
            return max(0.0, time.time() - int(match.group(1)))
    except (OSError, subprocess.SubprocessError):
        pass
    return None


def normalize_pool(pool):
    status = pool.get("status", pool.get("healthy", "UNKNOWN"))
    if isinstance(status, dict):
        status = status.get("status", status.get("state", "UNKNOWN"))
    return {
        "name": str(pool.get("name") or pool.get("id") or "unknown"),
        "health": str(status or "UNKNOWN"),
        "usedBytes": number(
            pool.get("allocated", pool.get("used", pool.get("used_bytes")))
        ),
        "totalBytes": number(pool.get("size", pool.get("total", pool.get("total_bytes")))),
    }


def normalize_alert(alert):
    return {
        "level": str(alert.get("level", alert.get("severity", "INFO"))),
        "message": str(
            alert.get("formatted", alert.get("text", alert.get("message", "")))
        )[:2048],
        "datetime": (
            str(alert["datetime"])[:64] if alert.get("datetime") is not None else None
        ),
    }


def read_state(path):
    try:
        with open(path, "r", encoding="utf-8") as state_file:
            state = json.load(state_file)
        return state if isinstance(state, dict) else {}
    except (OSError, ValueError):
        return {}


def write_state(path, counters):
    directory = os.path.dirname(os.path.abspath(path))
    temporary_path = path + ".tmp"
    with open(temporary_path, "w", encoding="utf-8") as state_file:
        json.dump({"cpu": counters}, state_file)
    os.replace(temporary_path, os.path.join(directory, os.path.basename(path)))


def main():
    base_url = os.environ["TRUENAS_URL"].rstrip("/")
    api_key = os.environ["TRUENAS_API_KEY"]
    worker_url = os.environ["WORKER_URL"].rstrip("/")
    worker_secret = os.environ["WORKER_SECRET"]
    truenas_ca_cert = os.environ.get("TRUENAS_CA_CERT")
    truenas_context = None
    if truenas_ca_cert:
        truenas_context = ssl.create_default_context()
        truenas_context.load_verify_locations(cafile=truenas_ca_cert)
    state_path = os.environ.get(
        "TRUENAS_MONITOR_STATE",
        os.path.join(os.path.dirname(os.path.abspath(__file__)), ".state.json"),
    )
    api_base = base_url + "/api/v2.0/"

    info = request_json(
        urllib.parse.urljoin(api_base, "system/info"),
        api_key,
        context=truenas_context,
    )
    pools_response = request_json(
        urllib.parse.urljoin(api_base, "pool"),
        api_key,
        context=truenas_context,
    )
    alerts_response = request_json(
        urllib.parse.urljoin(api_base, "alert/list"),
        api_key,
        context=truenas_context,
    )
    if not isinstance(info, dict):
        raise ValueError("TrueNAS system info response must be an object")
    if not isinstance(pools_response, list):
        raise ValueError("TrueNAS pool response must be a list")
    if not isinstance(alerts_response, list):
        raise ValueError("TrueNAS alert response must be a list")

    previous = read_state(state_path)
    counters = read_cpu_counters()
    payload = {
        "cpu_pct": calculate_cpu_percent(counters, previous.get("cpu")),
        "memory_pct": read_memory_percent(info),
        "load_avg": system_load(info),
        "uptime_seconds": system_uptime(info),
        "pools": [normalize_pool(pool) for pool in pools_response],
        "alerts": [normalize_alert(alert) for alert in alerts_response],
    }
    if counters is not None:
        write_state(state_path, counters)

    response = request_json(
        worker_url + "/api/ingest", worker_secret, method="POST", body=payload
    )
    print("TrueNAS snapshot accepted: " + json.dumps(response, separators=(",", ":")))


if __name__ == "__main__":
    main()
