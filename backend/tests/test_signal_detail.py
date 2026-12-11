from backend.services.signal_detail import stop_line


def test_stop_line_is_the_near_high_mark_of_the_yearly_range():
    assert stop_line(200, 100, 85) == 185
    assert stop_line(20, 10, 85) == 18.5
    assert stop_line(None, 10, 85) is None
    assert stop_line(10, 10, 85) is None
