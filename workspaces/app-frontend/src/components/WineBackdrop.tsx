import { geoBounds, geoNaturalEarth1, geoPath } from 'd3-geo';
import { useMemo } from 'react';
import { feature } from 'topojson-client';
import worldData from 'world-atlas/countries-110m.json';
import { countryInfo } from '../lib/countries';

const WIDTH = 1200;
const HEIGHT = 420;
const MAP_NAME_ALIASES: Record<string, string> = {
  US: 'United States of America',
  BA: 'Bosnia and Herz.',
  MK: 'Macedonia',
};

const topology = worldData as any;
const worldCollection = feature(topology, topology.objects.countries) as any;
const worldFeatures = worldCollection.features as any[];

export function WineBackdrop({ countryCode }: { countryCode: string | null }) {
  const { worldPath, targetPath } = useMemo(() => {
    const info = countryCode ? countryInfo(countryCode) : undefined;
    if (!countryCode || !info) return { worldPath: '', targetPath: '' };

    const targetName = MAP_NAME_ALIASES[countryCode.toUpperCase()] ?? info.en;
    const target = worldFeatures.find((item) => item.properties?.name === targetName);
    const projection = geoNaturalEarth1();

    const fitExtent: [[number, number], [number, number]] = [
      [WIDTH * 0.04, -20],
      [WIDTH * 0.96, HEIGHT - 100],
    ];

    if (target) {
      const bounds = geoBounds(target);
      const lonSpan = Math.abs(bounds[1][0] - bounds[0][0]);
      const latSpan = Math.abs(bounds[1][1] - bounds[0][1]);
      const focus =
        lonSpan > 60 || latSpan > 40
          ? {
              type: 'Feature',
              geometry: {
                type: 'MultiPoint',
                coordinates: [
                  [info.lon - 16, info.lat - 10],
                  [info.lon + 16, info.lat - 10],
                  [info.lon + 16, info.lat + 10],
                  [info.lon - 16, info.lat + 10],
                ],
              },
            }
          : target;
      projection.fitExtent(fitExtent, focus as any);
    } else {
      projection.fitExtent(fitExtent, {
        type: 'Feature',
        geometry: {
          type: 'MultiPoint',
          coordinates: [
            [info.lon - 12, info.lat - 8],
            [info.lon + 12, info.lat - 8],
            [info.lon + 12, info.lat + 8],
            [info.lon - 12, info.lat + 8],
          ],
        },
      } as any);
    }

    const pathGenerator = geoPath(projection);
    return {
      worldPath: pathGenerator(worldCollection) ?? '',
      targetPath: target ? (pathGenerator(target) ?? '') : '',
    };
  }, [countryCode]);

  return (
    <div aria-hidden='true' className='wine-backdrop'>
      {worldPath && (
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          preserveAspectRatio='xMidYMid slice'
          className='wine-backdrop-map absolute inset-0 h-full w-full'
        >
          <path
            d={worldPath}
            fill='none'
            stroke='currentColor'
            strokeOpacity={0.14}
            strokeWidth={0.7}
            vectorEffect='non-scaling-stroke'
          />
          {targetPath && (
            <path
              d={targetPath}
              fill='currentColor'
              fillOpacity={0.2}
              stroke='currentColor'
              strokeOpacity={0.42}
              strokeWidth={1}
              vectorEffect='non-scaling-stroke'
            />
          )}
        </svg>
      )}
    </div>
  );
}
