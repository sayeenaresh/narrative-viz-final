import sys, os
import pandas as pd

src = sys.argv[1] if len(sys.argv) > 1 else 'all_data_M_2025.xlsx'
os.makedirs('data', exist_ok=True)
df = pd.read_excel(src, dtype=str)
df.to_pickle('data/all.pkl')
print(df.shape)
