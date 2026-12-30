import sys, unittest; sys.path.insert(0, 'scripts')
from datetime import datetime as D
from match import opened, window, overlaps, names, blames
class T(unittest.TestCase):
    def test_time_zones(self):
        self.assertEqual(opened("Oct <var data-var='date'>19</var>, <var data-var='time'>23:58</var> - Oct 20, 14:10 PDT", 2025), D(2025, 10, 20, 6, 58))
        self.assertEqual(opened('Dec 17, 09:35 - 10:08 EST', 2025), D(2025, 12, 17, 14, 35))
        self.assertEqual(opened('Mar 2, 10:00 - 11:00 GMT-03:00', 2026), D(2026, 3, 2, 13, 0))
        self.assertEqual(opened('Oct 20, 08:00 - 11:00 CEST', 2026), D(2026, 10, 20, 6, 0))
    def test_page_zone_goes_first(self):
        self.assertEqual(opened('Mar 1, 16:45 - 23:40 IST', 2026, 'Mumbai'), D(2026, 3, 1, 11, 15))
        self.assertEqual(opened('Mar 1, 16:45 - 23:40 IST', 2026, 'Jerusalem'), D(2026, 3, 1, 14, 45))
    def test_closing_zone_is_not_used_for_the_start(self): self.assertEqual(opened('Oct 20, 09:36 - Oct 28, 15:07 CET', 2025, 'Paris'), D(2025, 10, 20, 7, 36))
    def test_entry_over_new_year(self): self.assertEqual(opened('Apr 2, 10:00 - Jan 5, 11:00 UTC', 2026), D(2025, 4, 2, 10, 0))
    def test_unknown_zone_is_dropped(self): self.assertIsNone(opened('Mar 2, 10:00 - 11:00 IST', 2026))
    def test_window_has_margins(self):
        a, b = window(dict(start='2025-10-20T06:48', end='2025-10-20T21:20')); self.assertEqual((a, b), (D(2025, 10, 20, 5, 48), D(2025, 10, 20, 23, 20)))
    def test_overlap(self): self.assertTrue(overlaps((1, 3), (2, 4))); self.assertFalse(overlaps((1, 2), (2, 4)))
    def test_names(self):
        r = lambda n: [dict(name=n)]
        self.assertTrue(names('aws', r('Amazon Web Services, Inc.'))); self.assertTrue(names('microsoft', r('Azure'))); self.assertTrue(names('google', r('Google LLC (GCP)')))
        self.assertFalse(names('aws', r('Laws & Co'))); self.assertFalse(names('cloudflare', r('Cloudinary')))
    def test_blames(self):
        self.assertEqual(blames('aws', 'Due to an AWS outage in us-east-1'), 'named'); self.assertEqual(blames('cloudflare', 'one of our upstream service providers is down'), 'upstream')
        self.assertIsNone(blames('google', 'We are investigating login errors'))
if __name__ == '__main__': unittest.main()
