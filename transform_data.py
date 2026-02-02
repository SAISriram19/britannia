import pandas as pd
import json
import os
import re

FILE_PATH = 'ERSA Material codes 28.03.2025.xlsx'
OUTPUT_JSON = 'material_hierarchy.json'
OUTPUT_EXCEL = 'material_hierarchy_flat.xlsx'

def extract_subcategory(description, group_name):
    desc = str(description).upper()
    
    patterns = {
        'BELT': {
            'V-BELT': r'V[\s\-]*BELT',
            'E-BELT': r'E[\.\s\-]*BELT',
            'TIMING BELT': r'TIMING[\s\-]*BELT|TOOTHED[\s\-]*BELT',
            'CONVEYOR BELT': r'CONVEYOR[\s\-]*BELT',
            'ENDLESS BELT': r'ENDLESS[\s\-]*BELT',
            'MODULAR BELT': r'MODULAR[\s\-]*BELT',
            'OTHER BELT': r'BELT'
        },
        'ELECTRICALS': {
            'CABLE & WIRE': r'CABLE|WIRE',
            'SWITCHES & RELAYS': r'SWITCH|RELAY',
            'MOTORS': r'MOTOR',
            'TRANSFORMERS': r'TRANSFORMER',
            'CONNECTORS': r'CONNECTOR|TERMINAL',
            'FUSES': r'FUSE',
            'LIGHTING': r'LED|LAMP|LIGHT',
            'SENSORS': r'SENSOR|PROXIMITY',
            'CONTACTORS': r'CONTACTOR',
            'OTHER ELECTRICAL': r'.*'
        },
        'ENG-SPARES - bearing': {
            'BALL BEARINGS': r'BALL[\s\-]*BEARING',
            'ROLLER BEARINGS': r'ROLLER[\s\-]*BEARING|CYLINDRICAL[\s\-]*BEARING',
            'THRUST BEARINGS': r'THRUST[\s\-]*BEARING',
            'NEEDLE BEARINGS': r'NEEDLE[\s\-]*BEARING',
            'TAPER BEARINGS': r'TAPER[\s\-]*BEARING|TAPERED[\s\-]*BEARING',
            'OTHER BEARINGS': r'BEARING'
        },
        'BUILDING MATERIAL': {
            'CEMENT & CONCRETE': r'CEMENT|CONCRETE',
            'PUTTY & SEALANTS': r'PUTTY|SEALANT',
            'PAINTS & COATINGS': r'PAINT|COATING',
            'ADHESIVES': r'ADHESIVE|GLUE',
            'INSULATION': r'INSULATION|FOAM',
            'OTHER BUILDING': r'.*'
        },
        'Chemicals & Consumab': {
            'LUBRICANTS': r'OIL|GREASE|LUBRICANT',
            'SOLVENTS': r'SOLVENT|THINNER',
            'ACIDS & BASES': r'ACID|ALKALI|BASE',
            'CLEANERS': r'CLEANER|CLEANING|DETERGENT',
            'COOLANTS': r'COOLANT|ANTIFREEZE',
            'OTHER CHEMICALS': r'.*'
        },
        'ENG-SPARES - tools': {
            'CUTTING TOOLS': r'DRILL|CUTTER|BLADE|SAW',
            'MEASURING TOOLS': r'GAUGE|METER|SCALE',
            'HAND TOOLS': r'WRENCH|SPANNER|SCREWDRIVER|HAMMER',
            'GRINDING TOOLS': r'GRINDING|WHEEL|DISC',
            'OTHER TOOLS': r'.*'
        }
    }
    
    if group_name in patterns:
        for subcat, pattern in patterns[group_name].items():
            if re.search(pattern, desc):
                return subcat
    
    words = desc.replace('-', ' ').replace('.', ' ').split()
    for word in words:
        if len(word) > 2 and word.isalpha():
            if word in ['SCREW', 'BOLT', 'NUT', 'WASHER']:
                return 'FASTENERS'
            elif word in ['PIPE', 'TUBE', 'HOSE']:
                return 'PIPING'
            elif word in ['VALVE', 'FITTING', 'COUPLING']:
                return 'FITTINGS'
            elif word in ['GEAR', 'PULLEY', 'SPROCKET']:
                return 'POWER TRANSMISSION'
            else:
                return word
    
    return 'MISCELLANEOUS'

def transform_data():
    try:
        xl = pd.ExcelFile(FILE_PATH)
        main_df = xl.parse('Main Sheet')
        group_df = xl.parse('Material Group')
        type_df = xl.parse('Material type')
    except FileNotFoundError:
        return
    except Exception as e:
        return

    group_df = group_df.iloc[:, 1:3]
    group_df.columns = ['Material Group', 'Material Group Desc']
    group_df['Material Group'] = group_df['Material Group'].astype(str).str.strip()
    
    type_df = type_df.iloc[:, 1:3]
    type_df.columns = ['Material Type', 'Material Type Desc']
    type_df['Material Type'] = type_df['Material Type'].astype(str).str.strip()

    main_df['Material Group'] = main_df['Material Group'].astype(str).str.strip()
    main_df['Material Type'] = main_df['Material Type'].astype(str).str.strip()

    merged_df = pd.merge(main_df, type_df, on='Material Type', how='left')
    merged_df = pd.merge(merged_df, group_df, on='Material Group', how='left')

    merged_df['Material Type Desc'] = merged_df['Material Type Desc'].fillna(merged_df['Material Type'])
    merged_df['Material Group Desc'] = merged_df['Material Group Desc'].fillna(merged_df['Material Group'])

    hierarchy = {}
    
    for type_desc, type_group in merged_df.groupby('Material Type Desc'):
        hierarchy[type_desc] = {}
        for group_desc, group_group in type_group.groupby('Material Group Desc'):
            hierarchy[type_desc][group_desc] = {}
            
            group_group = group_group.copy()
            group_group['Subcategory'] = group_group.apply(
                lambda row: extract_subcategory(row['Material description'], row['Material Group Desc']), 
                axis=1
            )
            
            for subcat, subcat_group in group_group.groupby('Subcategory'):
                items = []
                for _, row in subcat_group.iterrows():
                    item = {
                        'Material Code': str(row['Material']),
                        'Description': str(row['Material description']),
                        'Status': str(row['X-Plant Material Status']) if pd.notna(row['X-Plant Material Status']) else None,
                        'Unit': str(row['Base Unit of Measure']) if pd.notna(row['Base Unit of Measure']) else None,
                        'Created On': str(row['Created On']) if pd.notna(row['Created On']) else None,
                        'Last Change': str(row['Last Change']) if pd.notna(row['Last Change']) else None
                    }
                    items.append(item)
                hierarchy[type_desc][group_desc][subcat] = items

    with open(OUTPUT_JSON, 'w', encoding='utf-8') as f:
        json.dump(hierarchy, f, indent=4)

    merged_df['Subcategory'] = merged_df.apply(
        lambda row: extract_subcategory(row['Material description'], row['Material Group Desc']), 
        axis=1
    )
    
    cols = ['Material Type', 'Material Type Desc', 'Material Group', 'Material Group Desc', 'Subcategory',
            'Material', 'Material description', 'Base Unit of Measure', 'X-Plant Material Status', 
            'Created On', 'Last Change']
    remaining_cols = [c for c in merged_df.columns if c not in cols]
    final_cols = cols + remaining_cols
    
    final_cols = [c for c in final_cols if c in merged_df.columns]
    
    merged_df[final_cols].to_excel(OUTPUT_EXCEL, index=False)

if __name__ == "__main__":
    transform_data()