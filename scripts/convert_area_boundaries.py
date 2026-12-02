"""Convert Seoul's EPSG:5181 area shapefile ZIP into map-ready GeoJSON.

Usage: python scripts/convert_area_boundaries.py path/to/seoul-area.zip
"""
import json
import math
import struct
import sys
import zipfile
from pathlib import Path


def to_wgs84(x, y):
    # Inverse Transverse Mercator, GRS80, Korea Central Belt (EPSG:5181).
    a, inv_f = 6378137.0, 298.257222101
    f = 1 / inv_f
    e2 = f * (2 - f)
    ep2 = e2 / (1 - e2)
    e1 = (1 - math.sqrt(1 - e2)) / (1 + math.sqrt(1 - e2))
    lat0 = math.radians(38)
    def meridian(phi):
        return a * ((1-e2/4-3*e2**2/64-5*e2**3/256)*phi
            -(3*e2/8+3*e2**2/32+45*e2**3/1024)*math.sin(2*phi)
            +(15*e2**2/256+45*e2**3/1024)*math.sin(4*phi)
            -(35*e2**3/3072)*math.sin(6*phi))
    mu = (meridian(lat0) + y - 500000) / (a * (1-e2/4-3*e2**2/64-5*e2**3/256))
    phi = (mu + (3*e1/2-27*e1**3/32)*math.sin(2*mu)
        + (21*e1**2/16-55*e1**4/32)*math.sin(4*mu)
        + 151*e1**3/96*math.sin(6*mu) + 1097*e1**4/512*math.sin(8*mu))
    s, c = math.sin(phi), math.cos(phi)
    t = math.tan(phi)**2
    n = a / math.sqrt(1-e2*s*s)
    r = a*(1-e2)/(1-e2*s*s)**1.5
    q = ep2*c*c
    d = (x-200000)/n
    lat = phi - n*math.tan(phi)/r*(d*d/2-(5+3*t+10*q-4*q*q-9*ep2)*d**4/24
        +(61+90*t+298*q+45*t*t-252*ep2-3*q*q)*d**6/720)
    lon = math.radians(127) + (d-(1+2*t+q)*d**3/6
        +(5-2*q+28*t-3*q*q+8*ep2+24*t*t)*d**5/120)/c
    return [round(math.degrees(lon), 6), round(math.degrees(lat), 6)]


def convert(source):
    with zipfile.ZipFile(source) as archive:
        data = {ext: archive.read(next(n for n in archive.namelist() if n.lower().endswith('.'+ext))) for ext in ('shp', 'dbf')}
    dbf, shp = data['dbf'], data['shp']
    count = struct.unpack_from('<I', dbf, 4)[0]
    header, record_len = struct.unpack_from('<HH', dbf, 8)
    fields, offset = {}, 1
    for pos in range(32, header-1, 32):
        name = dbf[pos:pos+11].split(b'\0')[0].decode('ascii')
        size = dbf[pos+16]
        fields[name] = (offset, size)
        offset += size
    code_offset, code_len = fields['TRDAR_CD']
    pos, features = 100, {}
    for i in range(count):
        length = struct.unpack_from('>I', shp, pos+4)[0]*2
        block = shp[pos+8:pos+8+length]
        pos += 8+length
        shape_type = struct.unpack_from('<I', block, 0)[0]
        if shape_type != 5:
            continue
        parts, npoints = struct.unpack_from('<II', block, 36)
        starts = list(struct.unpack_from('<'+'I'*parts, block, 44)) + [npoints]
        points_offset = 44 + 4*parts
        polygons = []
        for j in range(parts):
            raw = [struct.unpack_from('<dd', block, points_offset+16*k) for k in range(starts[j], starts[j+1])]
            if len(raw) < 4:
                continue
            # Shapefile outer rings are clockwise; subsequent counterclockwise rings are holes.
            signed = sum(p[0]*q[1]-q[0]*p[1] for p, q in zip(raw, raw[1:]))
            ring = [to_wgs84(*point) for point in raw]
            if signed < 0 or not polygons:
                polygons.append([ring])
            else:
                polygons[-1].append(ring)
        code = dbf[header+i*record_len+code_offset:header+i*record_len+code_offset+code_len].decode('ascii').strip()
        if code and polygons:
            features[code] = {'type': 'MultiPolygon', 'coordinates': polygons}
    return features


if __name__ == '__main__':
    boundaries = convert(sys.argv[1])
    target = Path(__file__).resolve().parents[1] / 'public' / 'area-boundaries.json'
    target.write_text(json.dumps(boundaries, separators=(',', ':')), encoding='utf-8')
    print(f'{len(boundaries)} boundaries written to {target}')
