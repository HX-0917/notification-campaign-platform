#!/usr/bin/env python3
"""
Part 4 Load & Scaling Benchmark Script
- Generates a streaming CSV up to 2,000,000 recipients with O(1) memory.
- Uploads a multipart request to POST /campaigns and measures ingestion time.
  The benchmark client currently buffers the upload in memory.
- Polls GET /campaigns/{id} to report real-time queue drain and delivery throughput.

Usage examples:
  python scripts/load_test_2m.py --rows 5000 --channel EMAIL
  python scripts/load_test_2m.py --rows 2000000 --generate-only
"""

import argparse
import os
import time
import urllib.request
import urllib.error
import uuid
import json


def generate_csv(output_path: str, rows: int) -> float:
    start = time.perf_counter()
    with open(output_path, "w", encoding="utf-8", buffering=1024 * 1024) as f:
        f.write("recipientId,email,phone,timezone\n")
        for i in range(1, rows + 1):
            f.write(
                f"bench-{i:07d},user{i}@loadtest.example.com,+6012{i:07d},Asia/Kuala_Lumpur\n"
            )
    elapsed = time.perf_counter() - start
    size_mb = os.path.getsize(output_path) / (1024 * 1024)
    print(f"[CSV Generator] Generated {rows:,} rows ({size_mb:.2f} MB) in {elapsed:.2f}s ({rows / elapsed:,.0f} rows/s)")
    return elapsed


def upload_campaign(base_url: str, tenant_id: str, channel: str, csv_path: str) -> dict:
    boundary = f"----AppfuxionBench{uuid.uuid4().hex}"
    fields = {
        "tenantId": tenant_id,
        "name": f"Benchmark {channel} {int(time.time())}",
        "channel": channel,
        "messageTemplate": "Benchmark alert for {{recipientId}}",
        "transactional": "true",
    }

    body_parts = []
    for k, v in fields.items():
        body_parts.append(
            f"--{boundary}\r\n"
            f'Content-Disposition: form-data; name="{k}"\r\n\r\n'
            f"{v}\r\n".encode("utf-8")
        )

    file_header = (
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="file"; filename="{os.path.basename(csv_path)}"\r\n'
        f"Content-Type: text/csv\r\n\r\n"
    ).encode("utf-8")
    footer = f"\r\n--{boundary}--\r\n".encode("utf-8")

    with open(csv_path, "rb") as f:
        file_bytes = f.read()

    payload = b"".join(body_parts) + file_header + file_bytes + footer
    req = urllib.request.Request(
        f"{base_url.rstrip('/')}/campaigns",
        data=payload,
        method="POST",
        headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
    )

    t0 = time.perf_counter()
    try:
        with urllib.request.urlopen(req, timeout=300) as resp:
            raw = resp.read().decode("utf-8")
            dt = time.perf_counter() - t0
            data = json.loads(raw)
            print(f"[Ingestion API] HTTP {resp.status} in {dt:.2f}s -> campaignId={data.get('campaignId')} total={data.get('totalRecipients')}")
            return data
    except urllib.error.HTTPError as err:
        print(f"[Ingestion API] HTTP {err.code}: {err.read().decode('utf-8', errors='replace')}")
        raise


def poll_progress(base_url: str, campaign_id: str, duration_seconds: int = 15) -> None:
    deadline = time.time() + duration_seconds
    while time.time() < deadline:
        with urllib.request.urlopen(f"{base_url.rstrip('/')}/campaigns/{campaign_id}", timeout=15) as resp:
            detail = json.loads(resp.read().decode("utf-8"))
        c = detail["campaign"]
        print(
            f"[Worker Progress] status={c['status']} sent={c['sentCount']} "
            f"failed={c['failedCount']} pending={c['pendingCount']} "
            f"throughput={detail['throughputPerMinute']} msg/min backlog={detail['activeQueueBacklog']}"
        )
        if c["status"] in ("COMPLETED", "FAILED"):
            break
        time.sleep(2)


def main():
    parser = argparse.ArgumentParser(description="Benchmark 2M recipient CSV streaming & campaign ingestion")
    parser.add_argument("--rows", type=int, default=2000, help="Number of CSV rows to generate (e.g. 2000000)")
    parser.add_argument("--csv", default="scripts/generated-benchmark.csv", help="Output CSV path")
    parser.add_argument("--url", default="http://localhost:8080", help="Backend base URL")
    parser.add_argument("--tenant", default="tenant-maybank-01", help="Tenant ID")
    parser.add_argument("--channel", default="EMAIL", choices=["EMAIL", "SMS", "PUSH"])
    parser.add_argument("--generate-only", action="store_true", help="Only generate CSV without uploading")
    args = parser.parse_args()

    os.makedirs(os.path.dirname(args.csv) or ".", exist_ok=True)
    generate_csv(args.csv, args.rows)

    if not args.generate_only:
        res = upload_campaign(args.url, args.tenant, args.channel, args.csv)
        poll_progress(args.url, res["campaignId"])


if __name__ == "__main__":
    main()
