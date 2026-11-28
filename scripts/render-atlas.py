import hashlib
import json
import math
import sys
from pathlib import Path


def contains(ring, longitude, latitude):
    inside = False
    previous = ring[-1]
    for point in ring:
        if (point[1] > latitude) != (previous[1] > latitude):
            crossing = point[0] + (previous[0] - point[0]) * (latitude - point[1]) / (previous[1] - point[1])
            if longitude < crossing:
                inside = not inside
        previous = point
    return inside


def render(source):
    raw = source.read_bytes()
    if hashlib.sha256(raw).hexdigest() != '9e0729ee253ca7d7a5c4ae9395fb1902264c5377c52e224d13dd85010e2835d9':
        raise ValueError('Expected Natural Earth v5.1.2 ne_110m_land.geojson')
    polygons = []
    for feature in json.loads(raw)['features']:
        rings = feature['geometry']['coordinates']
        longitudes, latitudes = zip(*rings[0])
        polygons.append((min(longitudes), max(longitudes), min(latitudes), max(latitudes), rings))
    north = math.radians(24)
    tilt = math.radians(-12)
    paths = {key: [] for key in ['land', 'water']}
    for row in range(1, 155):
        latitude = -90 + row * 180 / 155
        lat = math.radians(latitude)
        steps = max(1, round(310 * math.cos(lat)))
        candidates = [item for item in polygons if item[2] <= latitude <= item[3]]
        for column in range(steps):
            longitude = -180 + (column + (row % 2) * .5) * 360 / steps
            delta = math.radians(longitude + 23)
            depth = math.sin(lat) * math.sin(north) + math.cos(lat) * math.cos(north) * math.cos(delta)
            if depth < .04:
                continue
            land = any(west <= longitude <= east and contains(rings[0], longitude, latitude) and not any(contains(hole, longitude, latitude) for hole in rings[1:]) for west, east, south, top, rings in candidates)
            if not land and (row + column) % 2:
                continue
            eastward = math.cos(lat) * math.sin(delta)
            downward = math.cos(lat) * math.sin(north) * math.cos(delta) - math.sin(lat) * math.cos(north)
            left = 350 + 341 * (eastward * math.cos(tilt) - downward * math.sin(tilt))
            top = 350 + 341 * (eastward * math.sin(tilt) + downward * math.cos(tilt))
            paths['land' if land else 'water'].append(f'M{left:.1f} {top:.1f}h.01')
    return '\n'.join(['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 700 700" fill="none">',
        '<defs><radialGradient id="o" cx=".35" cy=".32" r=".76"><stop stop-color="#faf8f1"/><stop offset=".72" stop-color="#f1eee4"/><stop offset="1" stop-color="#e3e1d5"/></radialGradient></defs>',
        '<circle cx="350" cy="350" r="341" fill="url(#o)"/>',
        '<g stroke-linecap="round">', f'<path stroke="#9eaa96" opacity=".5" stroke-width="1.15" d="{"".join(paths["water"])}"/>',
        f'<path stroke="#485549" stroke-width="2.05" d="{"".join(paths["land"])}"/>', '</g></svg>'])


if __name__ == '__main__':
    target = Path(__file__).resolve().parents[1] / 'web' / 'atlas.svg'
    target.write_text(render(Path(sys.argv[1])), encoding='utf-8')
