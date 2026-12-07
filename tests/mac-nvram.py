#!/usr/bin/env python3
"""The Mac's firmware memory in the installer test (tests/iso-test.sh, the Mac app's way):
the virtual machine says it's a MacBook Air, and its UEFI variable store (OVMF's) starts with
what a 2017 13" Air installed from the Mac app had (its `efibootmgr -v`): "Mac OS X" start
entries for macOS (first in BootOrder) and for the Mac app's installer partition. Haint Blue's
carrel-startup-disk then runs on real UEFI variable storage, at the end of the install and at
every start; this reads the store back and checks what it left.

    mac-nvram.py seed DISK OUT.json STATE.json   the entries to put in (virt-fw-vars --set-json)
    mac-nvram.py check VARS.fd DISK STATE.json   what's there now; exits 1 if it's wrong
"""
import json
import struct
import subprocess
import sys
import uuid

GLOBAL = "8be4df61-93ca-11d2-aa0d-00e098032b8c"
APPLE = "7c436110-ab2a-4bbb-a880-fe41995c9f82"
ESP_TYPE = "C12A7328-F81F-11D2-BA4B-00A0C93EC93B"


def table(disk):
    d = json.loads(subprocess.run(["sfdisk", "--json", disk], capture_output=True, text=True, check=True).stdout)
    t = d["partitiontable"]
    return t.get("sectorsize", 512), t["partitions"]


def node(t, st, body):
    return struct.pack("<BBH", t, st, 4 + len(body)) + body


def load_option(desc, number, start, size, guid, path):
    hd = node(4, 1, struct.pack("<IQQ", number, start, size) + uuid.UUID(guid).bytes_le + bytes([2, 2]))
    fp = node(4, 4, (path + "\0").encode("utf-16-le"))
    dp = hd + fp + bytes([0x7F, 0xFF, 4, 0])
    return struct.pack("<IH", 1, len(dp)) + (desc + "\0").encode("utf-16-le") + dp


def option_partition(opt):
    """(description, partition id or None) of a load option."""
    fplen = struct.unpack_from("<H", opt, 4)[0]
    i = 6
    while i + 1 < len(opt) and opt[i:i + 2] != b"\0\0":
        i += 2
    desc = opt[6:i].decode("utf-16-le", "replace")
    dp, j = opt[i + 2:i + 2 + fplen], 0
    while j + 4 <= len(dp):
        t, st, ln = dp[j], dp[j + 1], struct.unpack_from("<H", dp, j + 2)[0]
        if ln < 4:
            break
        if t == 4 and st == 1 and ln >= 42 and dp[j + 41] == 2:
            return desc, str(uuid.UUID(bytes_le=bytes(dp[j + 24:j + 40])))
        if t == 0x7F and st == 0xFF:
            break
        j += ln
    return desc, None


def seed(disk, out, state):
    _, parts = table(disk)
    byname = {p.get("name"): p for p in parts}
    mac, inst = byname["Macintosh HD"], byname["CARRELINST"]
    num = lambda p: parts.index(p) + 1   # noqa: E731
    variables = [
        {"name": "Boot0080", "guid": GLOBAL, "attr": 7,
         "data": load_option("Mac OS X", num(mac), mac["start"], mac["size"], mac["uuid"],
                             "\\System\\Library\\CoreServices\\boot.efi").hex()},
        {"name": "Boot0081", "guid": GLOBAL, "attr": 7,
         "data": load_option("Mac OS X", num(inst), inst["start"], inst["size"], inst["uuid"],
                             "\\EFI\\BOOT\\BOOTX64.EFI").hex()},
        {"name": "BootOrder", "guid": GLOBAL, "attr": 7, "data": struct.pack("<2H", 0x80, 0x81).hex()},
    ]
    json.dump({"version": 2, "variables": variables}, open(out, "w"), indent=1)
    json.dump({"macos": mac["uuid"].lower(), "installer": inst["uuid"].lower()}, open(state, "w"))
    print(f"seeded: Boot0080 Mac OS X -> macOS {mac['uuid']}, Boot0081 Mac OS X -> installer {inst['uuid']}, BootOrder 0080,0081")


def check(vars_fd, disk, state):
    st = json.load(open(state))
    out = subprocess.run(["virt-fw-vars", "-i", vars_fd, "--output-json", "/dev/stdout"],
                         capture_output=True, text=True, check=True).stdout
    vs = {(v["name"], v["guid"].lower()): bytes.fromhex(v["data"]) for v in json.loads(out[out.index("{"):])["variables"]}
    _, parts = table(disk)
    present = {p["uuid"].lower() for p in parts}
    esp = next((p["uuid"].lower() for p in parts if p["type"].upper() == ESP_TYPE), "")
    entries = {}
    for (name, guid), data in vs.items():
        if guid == GLOBAL and len(name) == 8 and name.startswith("Boot") and name[4:] != "Order":
            try:
                entries[name[4:]] = option_partition(data)
            except (struct.error, IndexError):
                entries[name[4:]] = ("?", None)
    order = vs.get(("BootOrder", GLOBAL), b"")
    order = ["%04X" % x for x in struct.unpack("<%dH" % (len(order) // 2), order[:len(order) // 2 * 2])]
    print("start entries: " + "; ".join(f"{k} {d or '(no name)'}{' -> ' + p if p else ''}" for k, (d, p) in sorted(entries.items())))
    print("BootOrder: " + ",".join(order))
    dev = vs.get(("efi-boot-device", APPLE), b"").decode("utf-8", "replace")
    chime = vs.get(("SystemAudioVolume", APPLE), b"")
    fails = []
    gone = [k for k, (_, p) in entries.items() if p in (st["macos"], st["installer"])]
    if gone:
        fails.append("start entries for erased macOS or the installer's partition still there: " + ", ".join(gone))
    stale = [k for k, (_, p) in entries.items() if p and p not in present]
    if stale:
        fails.append("start entries for partitions that are gone: " + ", ".join(stale))
    if "0080" in order or "0081" in order:
        fails.append("BootOrder still starts the old entries: " + ",".join(order))
    if not esp or esp not in dev.lower():
        fails.append(f"startup disk (efi-boot-device) isn't Haint Blue's EFI partition {esp}: {dev[:120]!r}")
    if chime[:1] != b"\x80":
        fails.append(f"startup chime not muted (SystemAudioVolume {chime.hex() or 'missing'})")
    for f in fails:
        print("WRONG " + f)
    if not fails:
        print(f"OK: no start entries for erased partitions; the startup disk is Haint Blue's EFI partition ({esp}); chime muted")
    return 0 if not fails else 1


if __name__ == "__main__":
    if sys.argv[1] == "seed":
        seed(*sys.argv[2:5])
    else:
        sys.exit(check(*sys.argv[2:5]))
