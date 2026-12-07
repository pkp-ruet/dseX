from array import array

from backend.services import rank_today as rt


def test_rank_moves_between_two_days():
    table = {
        "dates": ["2026-10-23", "2026-10-26", "2026-10-30"],
        "totals": [3, 3, 4],
        "by_code": {
            "AAA": (array("H", [0, 1, 2]), array("H", [3, 3, 1])),  # 3 -> 1: up 2
            "BBB": (array("H", [0, 2]), array("H", [1, 3])),         # 1 -> 3: down 2
            "CCC": (array("H", [0, 2]), array("H", [2, 2])),         # same place
            "DDD": (array("H", [2]), array("H", [4])),               # new
            "EEE": (array("H", [0]), array("H", [4])),               # gone: left out
        },
    }
    out = rt.rank_moves(table, "2026-10-23", "2026-10-30")
    assert out == {"from": "2026-10-23", "to": "2026-10-30", "places": {"AAA": 2, "BBB": -2}, "new": ["DDD"]}
    assert rt.rank_moves(table, None, "2026-10-30") is None
    assert rt.rank_moves(table, "2026-10-01", "2026-10-30") is None


def test_top_days_counts_days_in_the_top_since_the_rule_change():
    table = {
        "dates": ["d0", "d1", "d2", "d3"],
        "totals": [3, 3, 3, 3],
        "by_code": {
            "AAA": (array("H", [0, 1, 2, 3]), array("H", [1, 5, 1, 1])),
            "BBB": (array("H", [0, 1, 2, 3]), array("H", [9, 1, 9, 2])),
            "CCC": (array("H", [0, 1, 2, 3]), array("H", [2, 2, 2, 20])),  # not in today's top
        },
    }
    out = rt.top_days(table, 0, n=3, days=60)
    assert out == {"AAA": {"days": 3, "of": 4}, "BBB": {"days": 2, "of": 4}}
    # from the rule-change day at d2 on
    assert rt.top_days(table, 2, n=3)["AAA"] == {"days": 2, "of": 2}
    # the last 2 days only
    assert rt.top_days(table, 0, n=3, days=2)["BBB"] == {"days": 1, "of": 2}


def test_group_moves_up_and_down():
    pill = {"p1_biz": 5, "p2_health": 5, "p3_moat": 5, "p4_val": 5, "p5_div": 5}
    prev = {
        "UP": {"score": 50, **pill},
        "DN": {"score": 80, **pill},
        "SAME": {"score": 70, **pill},
    }
    cur = {
        "UP": {"score": 70, "settled": True, **{**pill, "p1_biz": 9}},
        "DN": {"score": 40, "settled": True, **{**pill, "p1_biz": 1}},
        "SAME": {"score": 71, "settled": True, **pill},
    }
    out = rt.group_moves(prev, cur)
    assert [(m["code"], m["from"], m["to"]) for m in out["up"]] == [("UP", "average", "good")]
    assert [(m["code"], m["from"], m["to"]) for m in out["down"]] == [("DN", "excellent", "weak")]
    assert out["up"][0]["reason"]["en"] and out["up"][0]["reason"]["bn"]
