#!/usr/bin/env python3
"""One pixel of a PNG, as #rrggbb, with Python alone (CI's static job has no PIL): 8-bit RGB or
RGBA, not interlaced (what Chrome's --screenshot writes).  png-pixel.py FILE X Y"""
import struct
import sys
import zlib


def pixel(path, x, y):
    data = open(path, "rb").read()
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        raise ValueError("not a PNG")
    pos, idat, w = 8, b"", 0
    while pos < len(data):
        n, kind = struct.unpack(">I4s", data[pos:pos + 8])
        body = data[pos + 8:pos + 8 + n]
        if kind == b"IHDR":
            w, h, depth, color, _c, _f, inter = struct.unpack(">IIBBBBB", body)
            if depth != 8 or color not in (2, 6) or inter:
                raise ValueError("only 8-bit RGB/RGBA, not interlaced")
            bpp = 3 if color == 2 else 4
        elif kind == b"IDAT":
            idat += body
        elif kind == b"IEND":
            break
        pos += n + 12
    raw, stride = zlib.decompress(idat), w * bpp
    prev = bytearray(stride)
    for row in range(y + 1):
        f, line = raw[row * (stride + 1)], bytearray(raw[row * (stride + 1) + 1:(row + 1) * (stride + 1)])
        for i in range(stride):
            a = line[i - bpp] if i >= bpp else 0
            b, c = prev[i], prev[i - bpp] if i >= bpp else 0
            if f == 1: line[i] = (line[i] + a) & 255
            elif f == 2: line[i] = (line[i] + b) & 255
            elif f == 3: line[i] = (line[i] + (a + b) // 2) & 255
            elif f == 4:
                p = a + b - c; pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                line[i] = (line[i] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        prev = line
    return "#%02x%02x%02x" % tuple(prev[x * bpp:x * bpp + 3])


if __name__ == "__main__":
    print(pixel(sys.argv[1], int(sys.argv[2]), int(sys.argv[3])))
