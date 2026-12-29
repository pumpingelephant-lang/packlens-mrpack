"""Recount Taskmarket listing metadata and check six posted splits offline."""
import csv
from collections import Counter
from decimal import Decimal
from pathlib import Path
from statistics import median


def records(filename):
    with Path(__file__).with_name(filename).open(encoding="utf8", newline="") as file:
        return list(csv.DictReader(file))


def units(raw):
    return Decimal(raw) / 1_000_000


listings = records("listings.csv")
splits = records("splits.csv")
assert len({t["code"] for t in listings}) == len(listings) == 500
bounties = [t for t in listings if t["mode"] == "bounty"]
print(len(listings), "completed rows,", len(bounties), "bounty rows")
print("Two biggest address groups", sorted(Counter(t["buyer_group"] for t in bounties).values())[-2:])
eligible = [t for t in bounties if t["tap"] == "0"]
print("No TAP requirement", len(eligible))
print("Submission medians with and without TAP",
      *(median(int(t["submissions"]) for t in bounties if t["tap"] == v) for v in ("1", "0")))
print("TAP | asset | listings | sum of pools | submissions | awards | pools of at least one")
for tap in ("1", "0"):
    for chain, asset in (("8453", "USDC"), ("4217", "OUSD")):
        rows = [t for t in bounties if (t["tap"], t["chain_id"]) == (tap, chain)]
        if rows:
            print(tap, asset, len(rows), sum(units(t["reward_raw"]) for t in rows),
                  sum(int(t["submissions"]) for t in rows), sum(int(t["awards"]) for t in rows),
                  sum(units(t["reward_raw"]) >= 1 for t in rows))
large = [t for t in eligible if units(t["reward_raw"]) >= 1]
assert {t["code"] for t in large} == {a["code"] for a in splits}
print("Code | pool | award rows | worker payments | payments of at least one")
for row in large:
    awards = [a for a in splits if a["code"] == row["code"]]
    assert len(awards) == int(row["awards"])
    assert sum(int(a["gross_raw"]) for a in awards) == int(row["reward_raw"])
    for award in awards:
        assert int(award["gross_raw"]) == int(award["worker_payment_raw"]) + int(award["platform_fee_raw"])
    paid = [units(a["worker_payment_raw"]) for a in awards]
    print(row["code"], units(row["reward_raw"]), len(paid), dict(Counter(map(str, paid))),
          sum(x >= 1 for x in paid))
print(len(splits), "award rows and", sum(units(a["worker_payment_raw"]) >= 1 for a in splits),
      "worker payments of at least one unit in these six tasks")
