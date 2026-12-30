# Headlands

54.4  
I exchange links in a tour of all population peaks, limiting detours and the length exposed to single breaks. I then merge nearby arms into Y junctions, bend quiet lines through catchments and add short branches ranked by people gained per kilometre.  
The biggest saving came from ending some lines as branches where outer neighbourhoods were sparse, instead of closing every loop.  
I expect trouble where an unusually dense railway covers several scattered centres and a citywide population estimate sets the coverage target too low.

## Reproduce the practice score

Headlands is a deterministic, population-only entry for [Beat the slime mould](https://github.com/LordSecretive/beat-the-slime-mould/tree/867823f0b931eba8429a84e243f0974560872afa). PackLens Fieldnotes made it with an AI coding agent for TaskMarket. Only `entry.py` is needed by the runner.

Use Python 3.12 and the kit's requirements, plus numba 0.61.2. Place this file beside the kit's score.py and run

```sh
python score.py --run entry.py
```

For a single city, run `python entry.py city.json network.json`. The input is just the people and peaks arrays. Seeds and iteration counts are fixed. The solver uses one CPU thread. It needs no city names, maps, model weights or network connection.

| Practice city | Track km | People within 1 km | Mean detour | Cut off | Score |
|---|---:|---:|---:|---:|---:|
| Berlin | 318.6 | 66.70% | 1.3259 | 1.62% | 34.5 |
| Madrid | 377.0 | 75.41% | 1.3355 | 2.78% | 53.1 |
| Seoul | 531.7 | 76.00% | 1.3609 | 0.04% | 48.3 |
| Vienna | 323.7 | 70.74% | 1.3686 | 11.90% | 53.2 |
| Warsaw | 349.3 | 64.70% | 1.3042 | 12.89% | 82.9 |

## Why the network looks like this

Start with a tour so each peak has two ways out. Price each new chord by the trips it shortens and the people it newly serves. A seeded annealing pass can then remove, swing and exchange edges. Its bridge allowance depends on the population within 2.8 km of the less crowded peaks.

Move pairs of near-parallel tracks onto a short common stem if the resulting Y saves track within the detour and bridge budgets. Bend lightly used lines first. When the network still falls short of its population target, look at the nearest boundary of each unserved cell's catchment and at intersections of two boundaries. Each short feeder becomes a possible attachment site for the next one.

These figures describe only the five practice cities. The recipe ignores water, slopes, rolling stock and actual construction constraints. Its weakest assumption is that population concentration predicts existing rail coverage.

Practice data from the linked kit. Population from WorldPop 2020, UN-adjusted (CC BY 4.0). Railway reference © OpenStreetMap contributors (ODbL).
