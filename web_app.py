from flask import Flask, render_template, jsonify, request, send_file
import json
import pandas as pd
import io
from datetime import datetime
import os

app = Flask(__name__)

with open('material_hierarchy.json', 'r', encoding='utf-8') as f:
    hierarchy_data = json.load(f)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/hierarchy')
def get_hierarchy():
    return jsonify(hierarchy_data)

@app.route('/api/materials/<path:hierarchy_path>')
def get_materials(hierarchy_path):
    try:
        parts = hierarchy_path.split('/')
        data = hierarchy_data
        
        for part in parts:
            data = data[part]
        
        if isinstance(data, list):
            return jsonify({
                'materials': data,
                'count': len(data),
                'path': hierarchy_path
            })
        else:
            subcategories = []
            total_items = 0
            for subcat, items in data.items():
                subcategories.append({
                    'name': subcat,
                    'count': len(items) if isinstance(items, list) else sum(len(v) for v in items.values())
                })
                total_items += len(items) if isinstance(items, list) else sum(len(v) for v in items.values())
            
            return jsonify({
                'subcategories': subcategories,
                'total_items': total_items,
                'path': hierarchy_path
            })
    except KeyError:
        return jsonify({'error': 'Path not found'}), 404

@app.route('/api/search')
def search_materials():
    query = request.args.get('q', '').lower()
    if not query:
        return jsonify({'results': []})
    
    results = []
    
    def search_recursive(data, path=[]):
        if isinstance(data, list):
            for material in data:
                if (query in material['Material Code'].lower() or 
                    query in material['Description'].lower()):
                    results.append({
                        **material,
                        'path': ' → '.join(path)
                    })
        elif isinstance(data, dict):
            for key, value in data.items():
                search_recursive(value, path + [key])
    
    search_recursive(hierarchy_data)
    return jsonify({'results': results[:100]})

@app.route('/api/export/<path:hierarchy_path>')
def export_materials(hierarchy_path):
    try:
        parts = hierarchy_path.split('/')
        data = hierarchy_data
        
        for part in parts:
            data = data[part]
        
        if not isinstance(data, list):
            return jsonify({'error': 'Invalid path for export'}), 400
        
        df = pd.DataFrame(data)
        
        output = io.BytesIO()
        with pd.ExcelWriter(output, engine='openpyxl') as writer:
            df.to_excel(writer, sheet_name='Materials', index=False)
        
        output.seek(0)
        
        filename = f"materials_{'_'.join(parts)}_{datetime.now().strftime('%Y%m%d')}.xlsx"
        
        return send_file(
            output,
            as_attachment=True,
            download_name=filename,
            mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        )
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/stats')
def get_stats():
    total_materials = 0
    total_groups = 0
    total_subcategories = 0
    
    for mat_type, groups in hierarchy_data.items():
        total_groups += len(groups)
        for group, subcats in groups.items():
            total_subcategories += len(subcats)
            for subcat, materials in subcats.items():
                total_materials += len(materials)
    
    return jsonify({
        'total_materials': total_materials,
        'total_groups': total_groups,
        'total_subcategories': total_subcategories,
        'material_types': len(hierarchy_data)
    })

@app.route('/api/add-material', methods=['POST'])
def add_material():
    try:
        data = request.json
        
        # Validate required fields
        required_fields = ['material_code', 'description', 'material_type', 'material_group', 'subcategory', 'unit']
        for field in required_fields:
            if not data.get(field):
                return jsonify({'error': f'Missing required field: {field}'}), 400
        
        # Check if material code already exists
        if material_exists(data['material_code']):
            return jsonify({'error': 'Material code already exists'}), 400
        
        # Create new material object
        new_material = {
            'Material Code': data['material_code'],
            'Description': data['description'],
            'Status': data.get('status'),
            'Unit': data['unit'],
            'Created On': datetime.now().isoformat(),
            'Last Change': datetime.now().isoformat()
        }
        
        # Add to hierarchy
        mat_type = data['material_type']
        mat_group = data['material_group'] 
        subcategory = data['subcategory']
        
        if mat_type not in hierarchy_data:
            hierarchy_data[mat_type] = {}
        if mat_group not in hierarchy_data[mat_type]:
            hierarchy_data[mat_type][mat_group] = {}
        if subcategory not in hierarchy_data[mat_type][mat_group]:
            hierarchy_data[mat_type][mat_group][subcategory] = []
            
        hierarchy_data[mat_type][mat_group][subcategory].append(new_material)
        
        # Save updated hierarchy
        save_hierarchy()
        
        return jsonify({'success': True, 'message': 'Material added successfully'})
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/bulk-edit', methods=['POST'])
def bulk_edit():
    try:
        data = request.json
        path = data.get('path', '').split('/')
        updates = data.get('updates', {})
        
        if len(path) != 3:
            return jsonify({'error': 'Invalid path for bulk edit'}), 400
            
        mat_type, mat_group, subcategory = path
        materials = hierarchy_data[mat_type][mat_group][subcategory]
        
        updated_count = 0
        for material in materials:
            if updates.get('status'):
                material['Status'] = updates['status']
                updated_count += 1
            if updates.get('unit'):
                material['Unit'] = updates['unit'] 
                updated_count += 1
            material['Last Change'] = datetime.now().isoformat()
        
        save_hierarchy()
        
        return jsonify({
            'success': True, 
            'message': f'Updated {updated_count} materials',
            'materials_affected': len(materials)
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/validate-material', methods=['POST'])
def validate_material():
    try:
        data = request.json
        material_code = data.get('material_code')
        
        if not material_code:
            return jsonify({'valid': False, 'error': 'Material code required'})
            
        # Check format (should be numeric)
        if not material_code.isdigit():
            return jsonify({'valid': False, 'error': 'Material code should be numeric'})
            
        # Check if exists
        if material_exists(material_code):
            return jsonify({'valid': False, 'error': 'Material code already exists'})
            
        return jsonify({'valid': True})
        
    except Exception as e:
        return jsonify({'valid': False, 'error': str(e)})

@app.route('/api/hierarchy-options')
def get_hierarchy_options():
    try:
        options = {
            'material_types': list(hierarchy_data.keys()),
            'material_groups': {},
            'subcategories': {}
        }
        
        for mat_type, groups in hierarchy_data.items():
            options['material_groups'][mat_type] = list(groups.keys())
            options['subcategories'][mat_type] = {}
            for group, subcats in groups.items():
                options['subcategories'][mat_type][group] = list(subcats.keys())
                
        return jsonify(options)
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

def material_exists(material_code):
    for mat_type, groups in hierarchy_data.items():
        for group, subcats in groups.items():
            for subcat, materials in subcats.items():
                for material in materials:
                    if material['Material Code'] == material_code:
                        return True
    return False

def save_hierarchy():
    with open('material_hierarchy.json', 'w', encoding='utf-8') as f:
        json.dump(hierarchy_data, f, indent=4)

if __name__ == '__main__':
    app.run(debug=True, port=5000)