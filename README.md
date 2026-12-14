# Your Career, Your City

**SI 649: Information Visualization | University of Michigan | Fall 2026**

## Project Overview

Your Career, Your City is an interactive narrative visualization that explores the relationship between occupational concentration and wages across U.S. metropolitan areas. The article is designed for college seniors and recent graduates evaluating potential job markets and relocation destinations.

Our project investigates two main questions:

- Do occupations pay more in metropolitan areas where they are concentrated?
- Does this wage advantage remain when pay is measured relative to overall local wage levels?

## Deployed Article

https://sayeenaresh.github.io/narrative-viz-final/

## Data Sources

The primary dataset is the May 2025 Occupational Employment and Wage Statistics (OEWS) survey from the U.S. Bureau of Labor Statistics.

- BLS OEWS: https://www.bls.gov/oes/
- U.S. geographic boundaries: https://github.com/topojson/us-atlas

The analysis includes 141,015 metro-occupation observations across 393 metropolitan areas and 824 detailed occupations. Of these, 136,276 observations contain complete employment, location quotient, and annual median wage data.

## Repository Structure

- index.html - Main article, page layout, and narrative content.
- article.js - Interactive visualization logic and linked interactions.
- data/article_data.js - Processed occupational and metropolitan data in JavaScript format.
- data/article_data.json - Processed occupational and metropolitan data in JSON format.
- data/states-10m.js - Geographic boundary data in JavaScript format.
- data/states-10m.json - Geographic boundary data in JSON format.
- vendor/d3.min.js - D3.js visualization library.
- vendor/topojson-client.min.js - TopoJSON library for geographic visualization.
- scripts/convert_raw.py - Converts the raw BLS file (all_data_M_2025.xlsx) to data/all.pkl.
- scripts/geocode.py - Assigns map coordinates to each metropolitan area (data/coords.json).
- scripts/prepare_data.py - Cleans the BLS data and builds the article data (data/article_data.json and .js).
- scripts/eda.py - Prints the exploratory data analysis summary used in the report.
- scripts/eda_figures.py - Generates the six EDA figures in the report (figures/).
- scripts/story_numbers.py - Recomputes the numbers quoted in the article.

## Running the Project Locally

1. Clone or download this repository.
2. Open index.html directly in a web browser, or start a local HTTP server from the project directory:

       python3 -m http.server 8000

   and open http://localhost:8000.

The required JavaScript libraries and processed visualization data are included in the repository. No additional JavaScript package installation is required.

## Visualizations

The article includes seven interactive visualization components:

1. Nationwide correlation beeswarm
2. Ranked metropolitan wage bar chart
3. Geographic distribution of career hubs
4. Occupational concentration versus pay scatterplot
5. A/B pay distribution comparison
6. Benchmark likelihood dumbbell plot
7. Occupational specialization heatmap

Shared controls allow readers to select occupations, filter by region and metropolitan employment size, adjust the concentration cutoff, search for metropolitan areas, and reset their selections.

## Analysis Methods

- Location quotient (LQ) measures occupational concentration relative to the national employment share.
- Relative pay is calculated by dividing an occupation's local median annual wage by the metro's all-occupation median annual wage.
- Spearman rank correlations measure associations between occupational wages, concentration, and overall metropolitan wage levels.
- A/B comparisons use 2,000 bootstrap resamples to estimate 95% confidence intervals for differences in group medians.
- Benchmark likelihood comparisons use 95% Wilson confidence intervals.
- Suppressed and top-coded observations are treated as missing values.

## Reproducibility

The processed data is included, so the article runs as is. To rebuild everything from the raw data:

1. Download the May 2025 "All data" file from the BLS OEWS tables page (https://www.bls.gov/oes/tables.htm) and unzip it to get all_data_M_2025.xlsx.
2. From the project folder, run:

       python3 scripts/convert_raw.py all_data_M_2025.xlsx
       python3 scripts/geocode.py
       python3 scripts/prepare_data.py
       python3 scripts/eda.py
       python3 scripts/eda_figures.py
       python3 scripts/story_numbers.py

Required Python packages: pandas, openpyxl, scipy, matplotlib, geonamescache.
python3 -m pip install pandas openpyxl scipy matplotlib geonamescache

## Revisions After Presentation Feedback

- Simplified the layout by removing card containers, shaded caption boxes, and indented callouts.
- Chart 2 now shows metro names in "All in view" when 50 or fewer metros are displayed.
- The map zooms to the selected region.
- Increased the contrast and size of secondary text and chart labels.
- Standardized chart controls and terminology across all views (e.g., "U.S. median wage", "Relative pay"), and moved the concentration cutoff to the shared filter bar.

## Limitations

The analysis uses cross-sectional employment and wage estimates rather than job vacancies or entry-level salaries. Relative pay does not directly account for geographic differences in living costs. Metropolitan areas receive equal weight in comparisons, and the observed relationships represent associations rather than causal effects.

## Technologies

- HTML
- CSS
- JavaScript
- D3.js
- TopoJSON
- Python for exploratory data analysis and preprocessing

## Contributors

Sayee Naresh Kumar, Hyunkyung Shin, Mengtong Jing
