"""Every mix of answers must give a plan that can really be followed."""
from itertools import combinations, product

import pytest

from server.models import EQUIPMENT, GOALS, JOINTS, LEVELS
from server.planner import CATALOG, POOL, RANK, WEEKDAYS, rules_plan

GEAR = dict(bodyweight={"Bodyweight"}, dumbbells={"Bodyweight", "Dumbbell"}, full_gym={e["gear"] for e in CATALOG.values()})


def test_every_choice_exists_and_fits_the_equipment():
    for job, by_gear in POOL.items():
        for gear, ids in by_gear.items():
            for i in ids:
                assert i in CATALOG, (job, i)
                assert CATALOG[i]["gear"] in GEAR[gear], (job, gear, i, CATALOG[i]["gear"])


@pytest.mark.parametrize("equipment", EQUIPMENT)
def test_all_plans(equipment):
    pains = [()] + [(j,) for j in JOINTS] + list(combinations(JOINTS, 2))
    for goal, level, days, sore in product(GOALS, LEVELS, range(1, 8), pains):
        who = (goal, level, days, equipment, sore)
        plan = rules_plan(goal, level, days, equipment, sore, "en")
        assert [d["day"] for d in plan["days"]] == WEEKDAYS[days], who  # as many days as the person chose
        assert len({d["name"] for d in plan["days"]}) == days, who
        for d in plan["days"]:
            ids = [x["ex"] for x in d["list"]]
            assert len(ids) == len(set(ids)) and len(ids) >= (1 if sore else 2), (who, d)
            for x in d["list"]:
                e = CATALOG[x["ex"]]
                assert not set(sore) & set(e["joints"]), (who, x)
                assert e["gear"] in GEAR[equipment], (who, x)
                assert RANK[e["level"]] <= RANK[level] + 1, (who, x)
                assert 1 <= x["sets"] <= 5 and 1 <= x["min"] <= x["max"] and 60 <= x["rest"] <= 180, (who, x)


def test_another_plan_is_different_and_still_valid():
    first = rules_plan("Build muscle", "Intermediate", 4, "full_gym", ("knee",), "en")
    for v in range(1, 6):
        plan = rules_plan("Build muscle", "Intermediate", 4, "full_gym", ("knee",), "en", variant=v)
        ids = [[x["ex"] for x in d["list"]] for d in plan["days"]]
        assert all(len(set(i)) == len(i) for i in ids) and not any("knee" in CATALOG[x]["joints"] for i in ids for x in i)
        assert plan != first


def test_arabic_names():
    plan = rules_plan("Build muscle", "Beginner", 2, "full_gym", (), "ar")
    assert plan["name"] == "الجسم كله" and [d["name"] for d in plan["days"]] == ["الجسم كله A", "الجسم كله B"]
