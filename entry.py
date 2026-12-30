"""Headlands | a rail mesh with local branches.

A city contains no railway information. Choose a rough coverage and bridge
budget from the size and concentration of its population. Build and improve
a connected core first, then route it through catchment disks and put short
feeders in places where the population gain per kilometre is still high.

Usage: python entry.py city.json network.json
"""

import os
import itertools

for _name in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "NUMBA_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ[_name] = "1"
import json
import math
import sys
import numpy as np
from numba import njit
from scipy.spatial.distance import cdist
from scipy.spatial import cKDTree
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import floyd_warshall, minimum_spanning_tree


@njit
def polish(t, length):
    """Reverse subpaths to shorten the seed tour under its cost matrix."""
    n = len(t)
    for _step in range(n * 4):
        benefit = 1.0e-10
        for i in range(n - 2):
            a = t[i]
            b = t[i + 1]
            for j in range(i + 2, n):
                c = t[j]
                d = t[(j + 1) % n]
                gain = length[a, b] + length[c, d] - length[a, c] - length[b, d]
                if gain > benefit:
                    besti, bestj, benefit = i + 1, j, gain
        if benefit == 1.0e-10:
            break
        while besti < bestj:
            t[besti], t[bestj] = t[bestj], t[besti]
            besti += 1
            bestj -= 1


@njit
def nearest(first, length):
    n = len(length)
    t = np.empty(n, dtype=np.int32)
    t[0] = first
    used = np.zeros(n, np.bool_)
    used[first] = True
    for i in range(1, n):
        low = 1e100
        for j in range(n):
            if not used[j] and length[t[i - 1], j] < low:
                low = length[t[i - 1], j]
                t[i] = j
        used[t[i]] = True
    return t


@njit
def cover(points, xy, a, b, r=0.99955):
    active = np.zeros((len(a), len(points)), np.bool_)
    for e in range(len(a)):
        x, y = xy[a[e]]
        u, v = xy[b[e]]
        lo = min(x, u) - r
        hi = max(x, u) + r
        bottom = min(v, y) - r
        top = max(v, y) + r
        dx = u - x
        dy = v - y
        den = max(1.0e-15, dx * dx + dy * dy)
        for k in range(len(points)):
            px, py = points[k]
            if px < lo or px > hi or py < bottom or py > top:
                continue
            t = max(0.0, min(1.0, ((px - x) * dx + (py - y) * dy) / den))
            active[e, k] = (px - x - t * dx) ** 2 + (py - y - t * dy) ** 2 <= r * r
    return active


@njit
def edge_gains(a, b, L, dist, weight):
    n = len(dist)
    score = np.zeros(len(a))
    for k in range(len(a)):
        x = a[k]
        y = b[k]
        l = L[k]
        if dist[x, y] <= l + 1e-7:
            continue
        acc = 0.0
        for i in range(n):
            u = dist[i, x] + l
            v = dist[i, y] + l
            if u >= dist[i, y] and v >= dist[i, x]:
                continue
            for j in range(i + 1, n):
                d = min(u + dist[y, j], v + dist[x, j])
                if d < dist[i, j]:
                    acc += (dist[i, j] - d) * weight[i, j]
        score[k] = acc * 2.0
    return score


def add_shortcuts(city, ring, target, credit):
    """Reduce detours with chords, pricing new service into each chord."""
    n = city.n
    D = city.D
    Z = city.area
    a, b = city.a, city.b
    L = D[a, b]
    edges = list(ring)
    seen = np.any(Z[edges], axis=0)
    adj = np.full((n, n), np.inf)
    np.fill_diagonal(adj, 0.0)
    adj[a[edges], b[edges]] = L[edges]
    adj[b[edges], a[edges]] = L[edges]
    dist = floyd_warshall(adj)
    for _ in range(n):
        det = np.sum(dist * city.w)
        if det < target:
            break
        gain = edge_gains(a, b, L, dist, city.w)
        fresh = city.demand * (~seen)
        val = city.incidence @ fresh
        cost = np.maximum(0.45 * L, L - credit * val)
        score = gain / cost
        e = int(np.argmax(score))
        if score[e] <= 0:
            break
        x = a[e]
        y = b[e]
        edges.append(e)
        seen |= Z[e]
        journey = dist[:, x, None] + L[e] + dist[None, y, :]
        dist = np.minimum(dist, np.minimum(journey, journey.T))
    return (
        sorted(edges),
        float(L[edges].sum()),
        float(city.demand[seen].sum()),
        float(np.sum(dist * city.w)),
    )


class Design:
    def __init__(self, source):
        data = np.array(source["people"], dtype=float)
        self.cells = np.ascontiguousarray(data[:, :2])
        self.pop = float(data[:, 2].sum())
        self.demand = data[:, 2] / data[:, 2].sum()
        self.peaks = np.array(source["peaks"], dtype=float)
        self.n = len(self.peaks)
        self.D = cdist(self.peaks, self.peaks)
        self.mst = float(minimum_spanning_tree(self.D).sum())
        self.a, self.b = np.triu_indices(self.n, 1)
        self.area = cover(self.cells, self.peaks, self.a, self.b)
        self.incidence = csr_matrix(self.area, dtype=np.float64)
        self.nodeset = np.min(cdist(self.cells, self.peaks), axis=1) <= 0.99955
        self.id = np.zeros_like(self.D, dtype=int)
        self.id[self.a, self.b] = self.id[self.b, self.a] = np.arange(len(self.a))
        self.credit = np.zeros_like(self.D)
        self.credit[self.a, self.b] = self.credit[self.b, self.a] = self.incidence @ (
            self.demand * (~self.nodeset)
        )
        centre = np.linalg.norm(self.peaks, axis=1)
        weights = 0.50 + 0.26 * np.exp(-centre / 16) + 0.24 * (1.0 - np.arange(self.n) / self.n)
        W = weights[:, None] * weights[None, :]
        np.fill_diagonal(W, 0)
        self.w = W / W.sum() / np.maximum(self.D, 1e-8)

    def rings(self, count=16):
        """Sample tours from several prices for covering new cells."""
        rng = np.random.default_rng(29173)
        yielded = set()
        for credit in [0.0, 145.0, 330.0, 630.0]:
            C = np.maximum(self.D * 0.43, self.D - self.credit * credit)
            tours = []
            for j in range(108):
                if j % 2 == 0 or not tours:
                    t = nearest((j // 2) % self.n, C)
                else:
                    t = tours[rng.integers(min(4, len(tours)))][2].copy()
                    u, v, w, h = sorted(rng.choice(len(t), 4, replace=False))
                    t[u:h] = np.r_[t[w:h], t[v:w], t[u:v]]
                polish(t, C)
                nxt = np.roll(t, -1)
                k = tuple(sorted(self.id[t, nxt]))
                z = float(C[t, nxt].sum())
                if not any(x[1] == k for x in tours):
                    tours.append((z, k, t))
                tours.sort(key=lambda x: (x[0], x[1]))
            used = 0
            for _cost, k, _tour in tours:
                if k in yielded:
                    continue
                yielded.add(k)
                yield list(k)
                used += 1
                if used >= count // 4:
                    break

    def net(self, es):
        return dict(
            nodes=self.peaks.tolist(),
            links=[[int(self.a[i]), int(self.b[i])] for i in es],
            peaks=list(range(self.n)),
        )


@njit
def bridge_length(D, adj):
    """Upper bound on vulnerable core km, even if every peak is counted."""
    n = len(D)
    depth = np.full(n, -1, np.int32)
    low = np.empty(n, np.int32)
    pos = np.zeros(n, np.int32)
    prev = np.full(n, -1, np.int32)
    now = 0
    seen = 1
    total = 0.0
    depth[0] = 0
    low[0] = 0
    while now != -1:
        if pos[now] == n:
            up = prev[now]
            if up != -1:
                if low[now] > depth[up]:
                    total += D[now, up]
                low[up] = min(low[up], low[now])
            now = up
        else:
            j = pos[now]
            pos[now] += 1
            if not adj[now, j] or j == prev[now]:
                continue
            if depth[j] < 0:
                depth[j] = depth[now] + 1
                low[j] = depth[j]
                prev[j] = now
                now = j
                seen += 1
            else:
                low[now] = min(low[now], depth[j])
    return total if seen == n else 1.0e10


@njit
def metrics(D, adj, W):
    """Weighted all-pairs distance. W includes inverse straight-line distance."""
    n = len(D)
    d = np.full((n, n), 1.0e7)
    for i in range(n):
        d[i, i] = 0.0
        for j in range(n):
            if adj[i, j]:
                d[i, j] = D[i, j]
    for k in range(n):
        for i in range(n):
            l = d[i, k]
            if l > 1.0e6:
                continue
            for j in range(n):
                d[i, j] = min(d[i, j], l + d[k, j])
    return np.sum(d * W)


@njit
def tune_graph(
    seed,
    initial,
    D,
    W,
    ea,
    eb,
    ids,
    shortlist,
    weight,
    indices,
    indptr,
    price,
    limit,
    steps,
    exposure,
):
    n = len(D)
    np.random.seed(seed)
    used = np.zeros(len(ea), np.bool_)
    adj = np.zeros((n, n), np.bool_)
    count = np.zeros(len(weight), np.int32)
    degree = np.zeros(n, np.int32)
    length = 0.0
    for e in initial:
        used[e] = True
        i = ea[e]
        j = eb[e]
        degree[i] += 1
        degree[j] += 1
        adj[i, j] = True
        adj[j, i] = True
        length += D[i, j]
        for z in range(indptr[e], indptr[e + 1]):
            count[indices[z]] += 1
    serve = weight[count > 0].sum()
    # Trade kilometres for newly covered population under two soft budgets.
    # Only feasible bridge sets are eligible for the returned incumbent.
    loss = length - price * serve + 1140 * max(0.0, metrics(D, adj, W) - limit)
    high = 1.0e20
    record = used.copy()
    edits = np.empty(4, np.int32)
    temp = 2.0
    cool = (0.012 / temp) ** (1.0 / steps)
    # Try dropping, adding, swinging or exchanging nearby links.
    for step in range(steps):
        temp *= cool
        if step % 29 == 0:
            els = np.flatnonzero(used)
        e = els[np.random.randint(len(els))]
        if not used[e]:
            continue
        i, j = ea[e], eb[e]
        if np.random.random() < 0.5:
            i, j = j, i
        branch = np.random.random()
        if branch < 0.22:
            if degree[i] < 2 or degree[j] < 2:
                continue
            edits[0] = e
            num = 1
        elif branch < 0.38:
            k = shortlist[i, np.random.randint(1, min(n, 8))]
            e2 = ids[i, k]
            if used[e2]:
                continue
            edits[0] = e2
            num = 1
        elif branch < 0.64:
            if degree[j] < 2:
                continue
            k = shortlist[j if np.random.random() < 0.7 else i, np.random.randint(1, min(n, 7))]
            if k == i or adj[i, k]:
                continue
            edits[0] = e
            edits[1] = ids[i, k]
            num = 2
        elif branch < 0.82:
            if min(degree[i], degree[j]) < 2:
                continue
            k = shortlist[i, np.random.randint(1, min(n, 5))]
            m = shortlist[j, np.random.randint(1, min(n, 5))]
            if k == m or adj[k, m]:
                continue
            edits[0] = e
            edits[1] = ids[k, m]
            num = 2
        else:
            k = shortlist[i, np.random.randint(1, min(n, 7))]
            if adj[i, k]:
                continue
            u = np.random.randint(degree[k])
            m = -1
            for r in range(n):
                if adj[k, r]:
                    if u == 0:
                        m = r
                        break
                    u -= 1
            if m == j or adj[j, m]:
                continue
            edits[0] = e
            edits[1] = ids[k, m]
            edits[2] = ids[i, k]
            edits[3] = ids[j, m]
            num = 4
        l = length
        s = serve
        for z in range(num):
            f = edits[z]
            x = ea[f]
            y = eb[f]
            t = -1 if used[f] else 1
            degree[x] += t
            degree[y] += t
            adj[x, y] = not used[f]
            adj[y, x] = not used[f]
            l += t * D[x, y]
            for p in range(indptr[f], indptr[f + 1]):
                a = indices[p]
                count[a] += t
                if count[a] == 0:
                    s -= weight[a]
                elif t == 1 and count[a] == 1:
                    s += weight[a]
        bridges = bridge_length(D, adj)
        score = l - price * s + 0.075 * bridges + 2.25 * max(0.0, bridges - exposure)
        if score < loss + 16 * temp + 1.15 and bridges < 1.0e8:
            det = metrics(D, adj, W)
            score += max(-0.99, 71.0 * (det - limit)) + 1140 * max(0.0, det - limit)
        else:
            score = 1.0e30
        if score <= loss or np.random.random() < math.exp((loss - score) / temp):
            loss = score
            length = l
            serve = s
            for z in range(num):
                used[edits[z]] = not used[edits[z]]
            if bridges < exposure + 1.0e-6 and score < high:
                high = score
                record = used.copy()
        else:
            for z in range(num - 1, -1, -1):
                f = edits[z]
                x = ea[f]
                y = eb[f]
                t = 1 if used[f] else -1
                degree[x] += t
                degree[y] += t
                adj[x, y] = used[f]
                adj[y, x] = used[f]
                for p in range(indptr[f], indptr[f + 1]):
                    count[indices[p]] += t
    return record, high


def optimized(city, goal=1.342, seed=203, steps=27000, tries=6, price=145.0, exposure=0.0):
    D = city.D
    a = city.a
    b = city.b
    Z = city.incidence
    results = []
    for i, ring in enumerate(city.rings(tries)):
        if i >= tries:
            break
        initial = add_shortcuts(city, ring, goal, price)[0]
        rec, score = tune_graph(
            seed + i,
            np.asarray(initial),
            D,
            city.w,
            a,
            b,
            city.id,
            np.argsort(D, axis=1, kind="stable"),
            city.demand,
            Z.indices,
            Z.indptr,
            price,
            goal,
            steps,
            exposure,
        )
        es = np.flatnonzero(rec)
        adj = np.zeros(D.shape, np.bool_)
        adj[a[es], b[es]] = True
        adj = adj | adj.T
        det = metrics(D, adj, city.w)
        l = float(D[adj].sum() / 2)
        cov = city.demand[city.area[es].any(axis=0)].sum()
        assert bridge_length(D, adj) < exposure + 1.0e-6
        results.append((score, l, cov, det, es))
    return sorted(results, key=lambda r: r[0])[0]


RADIUS = 0.9994


@njit
def one_track(ax, ay, bx, by, index, points, dist2, edge, loc):
    dx = bx - ax
    dy = by - ay
    factor = 1.0 / max(1.0e-15, dx * dx + dy * dy)
    for i in range(len(points)):
        x = points[i, 0] - ax
        y = points[i, 1] - ay
        t = min(1.0, max(0.0, (x * dx + y * dy) * factor))
        v = (x - t * dx) ** 2 + (y - t * dy) ** 2
        if v < dist2[i]:
            dist2[i] = v
            edge[i] = index
            loc[i] = t


def near_track(xy, uv, points):
    dist2 = np.full(len(points), np.inf)
    edge = np.empty(len(points), int)
    loc = np.empty(len(points))
    for k, (u, v) in enumerate(uv):
        one_track(*xy[u], *xy[v], k, points, dist2, edge, loc)
    return dist2, edge, loc


def circle_cross(x, rad=RADIUS):
    a, b = cKDTree(x).query_pairs(2 * rad, output_type="ndarray").T
    dx = x[a] - x[b]
    s = (x[a] + x[b]) * 0.5
    scale = np.sqrt(np.maximum(0.0, rad * rad / np.sum(dx**2, axis=1) - 0.25))
    rise = dx[:, ::-1] * np.array([-1, 1]) * scale[:, None]
    return np.concatenate([s + rise, s - rise])


@njit
def best_return(points, new, d2, indptr, ids, pop):
    val = 0.0
    k = -1
    for i in range(len(points)):
        if d2[i] < 1.0e-10:
            continue
        mass = 0.0
        for j in range(indptr[i], indptr[i + 1]):
            c = ids[j]
            if new[c]:
                mass += pop[c]
        q = mass / math.sqrt(d2[i])
        if q > val:
            val = q
            k = i
    return k, val


class Reach:
    """Extend short branches to individual disks and disk intersections.

    Treat existing segments as continuous attachment sites. Each extension
    can support another. Split tracks at the taps just once, at the end.
    """

    def __init__(self, city, net):
        self.xy = X = np.array(net["nodes"], float)
        self.lines = E = np.array(net["links"], int)
        self.city = city
        d2, e, t = near_track(X, E, city.cells)
        active = self.open = d2 > 0.99955**2
        d = np.sqrt(d2[active])
        p = city.cells[active]
        u, v = E[e[active]].T
        proj = X[u] + (X[v] - X[u]) * t[active, None]
        tip = p + (proj - p) * (RADIUS / d)[:, None]
        points = np.concatenate([tip, circle_cross(p), p])
        self.points = points = np.ascontiguousarray(points[np.max(np.abs(points), axis=1) <= 30.45])
        self.dist2, self.edge, self.t = near_track(X, E, points)
        self.mask = (
            cKDTree(points)
            .sparse_distance_matrix(cKDTree(city.cells), 0.99955, output_type="coo_matrix")
            .tocsr()
        )
        self.segs = [(X[a], X[b]) for a, b in E]
        self.taps = []
        self.service = 1.0 - city.demand[active].sum()
        self.length = np.linalg.norm(X[E[:, 0]] - X[E[:, 1]], axis=1).sum()

    def expand(self, target):
        pop = self.city.demand
        pt = self.city.cells
        while self.service < target:
            i, v = best_return(
                self.points, self.open, self.dist2, self.mask.indptr, self.mask.indices, pop
            )
            if i < 0:
                break
            k = int(self.edge[i])
            t = float(self.t[i])
            x, y = self.segs[k]
            p = x + t * (y - x)
            q = self.points[i]
            self.taps.append((k, t))
            self.length += np.sqrt(self.dist2[i])
            one_track(*p, *q, len(self.segs), self.points, self.dist2, self.edge, self.t)
            self.segs.append((p, q))
            d = np.full(len(pt), np.inf)
            e = np.empty(len(pt), int)
            l = np.empty(len(pt))
            one_track(*p, *q, 0, pt, d, e, l)
            self.open &= d > 0.99955**2
            self.service = 1.0 - pop[self.open].sum()
        return self

    def finish(self):
        nodes = self.xy.tolist()
        links = []
        segs = [[(0.0, int(u)), (1.0, int(v))] for u, v in self.lines]
        for j, (k, t) in enumerate(self.taps):
            a, b = self.segs[len(self.lines) + j]
            v = next((i for s, i in segs[k] if abs(s - t) < 1.0e-9), None)
            if v is None:
                v = len(nodes)
                nodes.append(a.tolist())
                segs[k].append((t, v))
            segs.append([(0.0, v), (1.0, len(nodes))])
            nodes.append(b.tolist())
        for s in segs:
            pairs = sorted(s)
            links.extend([[u, v] for (_, u), (_, v) in zip(pairs, pairs[1:], strict=False)])
        return dict(nodes=nodes, links=links, peaks=list(range(self.city.n)))


@njit
def junction(xyz):
    """Geometric median of a candidate three-way junction."""
    point = xyz.sum(axis=0) / 3.0
    for _iteration in range(40):
        v = 0.0
        a = 0.0
        b = 0.0
        for x, y in xyz:
            g = 1.0 / max(1.0e-10, math.hypot(x - point[0], y - point[1]))
            a += g * x
            b += g * y
            v += g
        point[0] = a / v
        point[1] = b / v
    return point


def weighted_routes(city, X):
    padding = len(X) - city.n
    return np.pad(city.w, ((0, padding),) * 2)


def rework(city, net, cap, goal, price, max_knots=28):
    X = np.asarray(net["nodes"], float)
    E = np.array(net["links"], int)
    goal += 0.007
    weights = city.demand
    for _ in range(max_knots):
        n = len(X)
        D = cdist(X, X)
        a, b = E.T
        adj = np.zeros((n, n), bool)
        adj[a, b] = adj[b, a] = True
        W = weighted_routes(city, X)
        dist = metrics(D, adj, W)
        threshold = max(goal, dist)
        covered = cover(city.cells, X, a, b)
        count = covered.sum(axis=0)
        best = 0.003
        action = None
        graph = np.zeros((n + 1, n + 1), bool)
        graph[:n, :n] = adj
        extended = np.zeros_like(graph, float)
        extended[:n, :n] = D
        WL = np.pad(W, ((0, 1),) * 2)
        # Try trimmed triangles: a Y with a movable meeting point instead of two separate tracks.
        for i in range(n):
            neighbors = np.flatnonzero(adj[i])
            for j, k in itertools.combinations(neighbors, 2):
                direct = D[i, j] + D[i, k]
                if D[j, k] ** 2 >= D[i, j] ** 2 + D[i, k] ** 2 + 0.992 * D[i, j] * D[i, k]:
                    continue
                group = [i, int(j), int(k)]
                coords = X[group]
                q = junction(coords)
                if min(np.linalg.norm(coords - q, axis=1)) < 0.037:
                    continue
                lengths = np.linalg.norm(X - q, axis=1)
                gain = direct - lengths[group].sum()
                if gain < 0.007:
                    continue
                drop = ((a == i) & ((b == j) | (b == k))) | ((b == i) & ((a == j) | (a == k)))
                assert drop.sum() == 2
                reduced = count - covered[drop].sum(axis=0)
                old = weights[(count > 0) & (reduced == 0)].sum()
                group = np.array(group)
                graph[:n, :n] = adj
                graph[:n, n] = False
                graph[n, :n] = False
                graph[group, n] = graph[n, group] = True
                graph[i, j] = graph[j, i] = graph[i, k] = graph[k, i] = False
                extended[n, :n] = extended[:n, n] = lengths
                branch = bridge_length(extended, graph)
                if branch > cap + 1.0e-6:
                    continue
                now = metrics(extended, graph, WL)
                if now > threshold + 2.0e-5:
                    continue
                bigger = np.vstack([X, q])
                last = np.full(3, n, dtype=int)
                used = cover(city.cells, bigger, group, last).any(axis=0)
                extra = weights[(reduced == 0) & used].sum() - old
                value = gain + price * extra - 108.0 * (now - dist)
                if value > best:
                    best = value
                    action = (bigger, np.vstack((E[~drop], np.stack([group, last], axis=1))))
        if action is None:
            break
        X, E = action
    return dict(nodes=X.tolist(), links=E.tolist(), peaks=list(range(city.n)))


@njit
def offset(x, y, u, v, cx, cy):
    dx = u - x
    dy = v - y
    wx = cx - x
    wy = cy - y
    t = max(0.0, min(1.0, (wx * dx + wy * dy) / max(1.0e-16, dx * dx + dy * dy)))
    return (wx - t * dx) ** 2 + (wy - t * dy) ** 2


@njit
def current_mask(x, y, u, v, cells):
    n = len(cells)
    hits = np.zeros(n, np.bool_)
    for i in range(n):
        hits[i] = offset(x, y, u, v, cells[i, 0], cells[i, 1]) <= 0.99955**2
    return hits


@njit
def insertion(x, y, u, v, cells, count, pop, options, price, weight, max_jump):
    best_cost = 0.0
    bestx, besty = x, y
    direct = math.hypot(x - u, y - v)
    best_delta = 0.0
    # consider only the part of the demand field near this stretch of track
    indices = np.empty(len(cells), np.int32)
    num = 0
    baseline = 0.0
    margin = min(2.2, math.sqrt((0.5 * direct + 0.5 * max_jump) ** 2 - (0.5 * direct) ** 2))
    for i in range(len(cells)):
        if count[i]:
            continue
        d = offset(x, y, u, v, cells[i, 0], cells[i, 1])
        if d <= 0.99955**2:
            baseline += pop[i]
        if d < (margin + 1.0001) ** 2:
            indices[num] = i
            num += 1
    for j in range(len(options) + num):
        if j < len(options):
            ax = options[j, 0]
            ay = options[j, 1]
            if (
                ax < min(x, u) - margin
                or ax > max(x, u) + margin
                or ay < min(y, v) - margin
                or ay > max(y, v) + margin
            ):
                continue
        else:
            # one disk alone: bend just far enough to serve it
            i = indices[j - len(options)]
            px = cells[i, 0]
            py = cells[i, 1]
            t = max(0.0, min(1.0, ((u - x) * (px - x) + (v - y) * (py - y)) / (direct * direct)))
            dx = x + t * (u - x) - px
            dy = y + t * (v - y) - py
            d = math.hypot(dx, dy)
            if d <= 0.99955 or d > 1.0 + margin:
                continue
            ax = px + dx * (RADIUS / d)
            ay = py + dy * (RADIUS / d)
        l1 = math.sqrt((x - ax) ** 2 + (y - ay) ** 2)
        l2 = math.sqrt((u - ax) ** 2 + (v - ay) ** 2)
        delta = l1 + l2 - direct
        if delta > max_jump or min(l1, l2) < 0.04:
            continue
        gain = -baseline
        for k in range(num):
            i = indices[k]
            px = cells[i, 0]
            py = cells[i, 1]
            if (
                offset(x, y, ax, ay, px, py) <= 0.99955**2
                or offset(ax, ay, u, v, px, py) <= 0.99955**2
            ):
                gain += pop[i]
        cost = weight * delta - price * gain
        if cost < best_cost - 1.0e-8:
            bestx, besty = ax, ay
            best_cost = cost
            best_delta = delta
    return bestx, besty, best_cost, best_delta


def load_map(city, edges, X):
    D = cdist(X, X)
    W = weighted_routes(city, X)
    graph = np.full_like(D, np.inf)
    i, j = np.array(edges).T
    l = D[i, j]
    graph[i, j] = graph[j, i] = l
    routes = floyd_warshall(graph, directed=False)
    weight = []
    for a, b in edges:
        through = routes[:, a, None] + routes[b, :][None, :] + D[a, b]
        weight.append(float(2.0 * W[through <= routes + 1.0e-6].sum()))
    return np.array(weight), float(np.sum(routes * W))


def bend(city, net, costs=(24.0, 56.0, 99.0, 165.0, 260.0, 410.0), stretch=0.036):
    pairs = np.asarray(net["links"], int)
    a, b = pairs.T
    X = np.asarray(net["nodes"], float)
    D = cdist(X, X)
    cells = city.cells
    mass = city.demand
    count = cover(cells, X, a, b).sum(axis=0).astype(np.int32)
    corners = circle_cross(cells)
    corners = np.ascontiguousarray(corners[np.max(np.abs(corners), axis=1) < 30.42])
    index = cKDTree(corners)
    # Hold heavily used links closer to a straight line.
    traffic, det = load_map(city, pairs, X)
    limiter = 1 + traffic * 165.0
    length = D[a, b]
    slack = length * np.minimum(0.095, stretch * 2.3 / limiter)
    routes = [[X[u], X[v]] for u, v in pairs]
    choices = []
    for i, (u, v) in enumerate(pairs):
        opts = corners[index.query_ball_point((X[u] + X[v]) * 0.5, length[i] * 0.5 + 1.5)]
        choices.append(np.ascontiguousarray(opts))
    gen = np.random.default_rng(391)
    for price in costs:
        for i in gen.permutation(len(a)):
            if slack[i] < 1.0e-6:
                continue
            path = routes[i]
            for k in range(len(path) - 2, -1, -1):
                u, v = path[k : k + 2]
                if np.linalg.norm(v - u) < 0.22:
                    continue
                before = current_mask(*u, *v, cells)
                count -= before
                x, y, cost, incr = insertion(
                    *u, *v, cells, count, mass, choices[i], price, limiter[i], slack[i]
                )
                if cost < 0:
                    w = np.array([x, y])
                    path.insert(k + 1, w)
                    slack[i] -= incr
                    det += traffic[i] * incr
                    count += current_mask(*u, *w, cells)
                    count += current_mask(*w, *v, cells)
                else:
                    count += before
    out = dict(nodes=X.tolist(), links=[], peaks=list(range(city.n)))
    for (u, v), path in zip(net["links"], routes, strict=True):
        for w in path[1:-1]:
            j = len(out["nodes"])
            out["nodes"].append(w.tolist())
            out["links"].append([u, j])
            u = j
        out["links"].append([u, v])
    return out, det, mass[count > 0].sum()


def strategy(city):
    """Allow more branches when even a long feeder would serve few people.

    The lower quintile of catchment populations describes the outer peaks.
    The highest-density cells describe how concentrated the whole city is.
    Both estimates are crude, especially in multi-center urban areas.
    """
    surface = city.demand @ (cdist(city.cells, city.peaks) <= 2.8)
    low = np.quantile(surface, 0.2) * city.pop
    base = city.mst
    factor = (
        np.clip(1.0 - low / 35750, 0.0, 1.0) ** 0.88
        / max(1.0, city.pop / 6.5e6) ** 1.2
        * min(1.0, city.n / 48.0) ** 2
    )
    bridge_cap = base * (0.001 + 0.287 * factor)
    ranked = np.sort(city.demand)[::-1]
    top = ranked[:500].sum()
    target = np.clip(
        0.648
        + 0.096 * math.log(city.pop / 3e6)
        + 0.2 * (ranked[:800].sum() - 0.67)
        + 0.27 * max(0.0, top - 0.52),
        0.606,
        0.759,
    )
    goal = 1.342 + 0.067 * factor
    rate = (
        161.0
        + 190 * max(0.0, target - city.demand[(city.area.any(axis=0))].sum())
        + 105.0 * max(0.0, (0.59 - top) / 0.25)
    )
    return target, goal, rate, bridge_cap


def solve(city):
    target, goal, price, cap = strategy(city)
    *_, e = optimized(city, goal, steps=52000, tries=16, price=price, exposure=cap)
    net = rework(city, city.net(e), cap, goal, price * 0.79)

    b, _, _ = bend(city, net, stretch=0.052)
    r = Reach(city, b).expand(target)

    return r.finish()


def design(source):
    anchors = source["peaks"]
    if len(anchors) < 4:
        if len(anchors) < 2:
            raise ValueError("At least two separate peaks are required")
        return dict(
            nodes=anchors,
            links=[[i, j] for i, j in itertools.combinations(range(len(anchors)), 2)],
            peaks=list(range(len(anchors))),
        )
    return solve(Design(source))


if __name__ == "__main__":
    with open(sys.argv[1], encoding="utf-8") as inp:
        network = design(json.load(inp))
    with open(sys.argv[2], "w", encoding="utf-8") as out:
        json.dump(network, out, allow_nan=False, separators=(",", ":"))
