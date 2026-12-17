import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location('worker', Path(__file__).resolve().parents[1] / 'global-market-worker.py')
worker = importlib.util.module_from_spec(spec)
spec.loader.exec_module(worker)

class HistoryTests(unittest.TestCase):
    def test_refresh_merges_dates_and_detects_adjustment(self):
        old = [{'date':'2026-10-23','close':100}, {'date':'2026-10-26','close':101}]
        new = [{'date':'2026-10-26','close':101}, {'date':'2026-10-27','close':102}]
        self.assertEqual([c['close'] for c in worker.merge_history(old, new)], [100,101,102])
        self.assertIsNone(worker.merge_history(old, [{'date':'2026-10-26','close':50.5}]))
        self.assertIsNone(worker.merge_history(old, [{'date':'2026-10-28','close':103}]))

    def test_daily_date_is_the_exchange_date(self):
        import pandas as pd
        frame = pd.DataFrame({'Open':[100], 'High':[101], 'Low':[99], 'Close':[100], 'Volume':[10]},
                             index=pd.DatetimeIndex(['2026-10-27'], tz='Asia/Tokyo'))
        result = worker.encode_history(frame)[0]
        self.assertEqual(result['date'], '2026-10-27')
        self.assertEqual(result['timestamp'], '2026-10-27T00:00:00Z')

if __name__ == '__main__':
    unittest.main()
