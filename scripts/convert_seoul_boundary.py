"""Convert the Seoul city boundary shapefile ZIP from EPSG:5181 to GeoJSON.

Usage: python scripts/convert_seoul_boundary.py path/to/seoul-city.zip
"""
import json
import struct
import sys
import zipfile
from pathlib import Path

from convert_area_boundaries import to_wgs84

with zipfile.ZipFile(sys.argv[1]) as archive:
    shp = archive.read(next(name for name in archive.namelist() if name.lower().endswith('.shp')))

length = struct.unpack_from('>I', shp, 104)[0] * 2
block = shp[108:108 + length]
if struct.unpack_from('<I', block)[0] != 5:
    raise ValueError('Expected a polygon shapefile')
parts, count = struct.unpack_from('<II', block, 36)
if parts != 1:
    raise ValueError('Expected one Seoul boundary ring; inspect the source before updating')
offset = 44 + parts * 4
ring = [to_wgs84(*struct.unpack_from('<dd', block, offset + i * 16)) for i in range(count)]
if len(ring) < 4 or ring[0] != ring[-1]:
    raise ValueError('Invalid boundary ring')
target = Path(__file__).resolve().parents[1] / 'public' / 'seoul-boundary.json'
target.write_text(json.dumps({'type': 'Polygon', 'coordinates': [ring]}, separators=(',', ':')), encoding='utf-8')
print(f'{len(ring)} boundary points written to {target}')
