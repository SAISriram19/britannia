# Britania Material Explorer

This project transforms a flat list of material codes into a structured, interactive hierarchy with a web-based interface.

## Data Transformation

The system reads the source Excel file and creates a 3-level nested hierarchy:
- Material Type → Material Group → Subcategory → Items
- Smart subcategorization automatically groups similar items
- Exports structured data to JSON and Excel formats

## Web Interface

Built with Flask, featuring:
- Tree-view navigation with expandable hierarchy
- Real-time search across all materials
- Export functionality for any subcategory
- Add new materials with guided hierarchy selection
- Bulk edit capabilities for material families
- Data validation to ensure consistency
- Responsive design for desktop and mobile

## How to Run

Open a terminal in this folder and run:
```
venv\Scripts\python web_app.py
```
Then open your browser to: http://localhost:5000

Alternatively, double-click `start_flask.bat`

## Key Features

### Navigation & Search
- Expandable tree-view hierarchy browser
- Global search with contextual results
- Breadcrumb navigation showing current location

### Data Management
- Add new materials with enforced hierarchy path
- Bulk edit status and units for entire subcategories
- Real-time validation of material codes
- Export any subcategory to Excel

### Data Consistency
- Guided material creation prevents inconsistent entries
- Validation ensures unique material codes
- Bulk operations maintain data integrity
- Automatic timestamp tracking for changes

## Data Structure

The system creates a 3-level hierarchy:

**Level 1: Material Type**
- Spare Parts (44,693 materials)

**Level 2: Material Groups (27 groups)**
- BELT (1,542 items)
- ELECTRICALS (8,702 items)  
- ENG-SPARES - bearing (1,752 items)
- ENG-SPARES - canvass (1,645 items)
- And 23 more groups

**Level 3: Smart Subcategories**
- BELT: V-BELT (302), TIMING BELT (172), E-BELT (68), CONVEYOR BELT (36)
- ELECTRICALS: SWITCHES & RELAYS (889), CABLE & WIRE (564), MOTORS (554)
- BEARINGS: BALL BEARINGS, ROLLER BEARINGS, THRUST BEARINGS

## Project Files

- `web_app.py`: Flask web application with full CRUD operations
- `transform_data.py`: Data processing script
- `templates/`: HTML templates with modals for data entry
- `static/`: CSS and JavaScript files with form handling
- `material_hierarchy.json`: Generated hierarchy data (auto-updated)
- `material_hierarchy_flat.xlsx`: Flat file with subcategories
- `venv/`: Virtual environment
