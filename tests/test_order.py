from order import reached, needed, by_past
def test_register_alone_is_a_straight_line(): assert reached([(100, 10)], 50) == 5
def test_first_group_comes_first(): assert reached([(10, 5), (90, 5)], 10) == 5
def test_more_calls_than_suppliers(): assert reached([(10, 5), (90, 5)], 1000) == 10
def test_needed(): assert needed([(10, 5), (90, 5)], .5) == 10 and needed([(100, 10)], .5) == 50 and needed([(5, 0)], .5) is None
def test_groups_sorted_by_past(): assert by_past([dict(past=0, hit=None), dict(past=2, hit='named'), dict(past=0, hit='named'), dict(past=1, hit=None)]) == [(1, 1), (1, 0), (2, 1)]
