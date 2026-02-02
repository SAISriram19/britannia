class MaterialExplorer {
    constructor() {
        this.hierarchyData = null;
        this.currentPath = [];
        this.searchTimeout = null;
        
        this.init();
    }
    
    async init() {
        await this.loadHierarchy();
        await this.loadStats();
        this.setupEventListeners();
        this.renderTree();
    }
    
    async loadHierarchy() {
        try {
            const response = await fetch('/api/hierarchy');
            this.hierarchyData = await response.json();
        } catch (error) {
            console.error('Failed to load hierarchy:', error);
        }
    }
    
    async loadStats() {
        try {
            const response = await fetch('/api/stats');
            const stats = await response.json();
            
            document.getElementById('totalMaterials').textContent = stats.total_materials.toLocaleString();
            document.getElementById('totalGroups').textContent = stats.total_groups;
            document.getElementById('totalSubcategories').textContent = stats.total_subcategories;
            
            const welcomeStats = document.getElementById('welcomeStats');
            welcomeStats.innerHTML = `
                <div class="welcome-stat">
                    <span class="welcome-stat-number">${stats.total_materials.toLocaleString()}</span>
                    <span class="welcome-stat-label">Total Materials</span>
                </div>
                <div class="welcome-stat">
                    <span class="welcome-stat-number">${stats.total_groups}</span>
                    <span class="welcome-stat-label">Groups</span>
                </div>
                <div class="welcome-stat">
                    <span class="welcome-stat-number">${stats.total_subcategories}</span>
                    <span class="welcome-stat-label">Subcategories</span>
                </div>
            `;
        } catch (error) {
            console.error('Failed to load stats:', error);
        }
    }
    
    setupEventListeners() {
        const searchInput = document.getElementById('searchInput');
        const clearSearch = document.getElementById('clearSearch');
        
        searchInput.addEventListener('input', (e) => {
            clearTimeout(this.searchTimeout);
            const query = e.target.value.trim();
            
            if (query) {
                clearSearch.style.display = 'block';
                this.searchTimeout = setTimeout(() => this.performSearch(query), 300);
            } else {
                clearSearch.style.display = 'none';
                this.clearSearch();
            }
        });
        
        clearSearch.addEventListener('click', () => {
            searchInput.value = '';
            clearSearch.style.display = 'none';
            this.clearSearch();
        });
        
        const tableSearch = document.getElementById('tableSearch');
        tableSearch.addEventListener('input', (e) => {
            this.filterTable(e.target.value);
        });
        
        document.getElementById('exportBtn').addEventListener('click', () => {
            this.exportCurrentView();
        });

        document.getElementById('addMaterialBtn').addEventListener('click', () => {
            this.showAddMaterialModal();
        });

        document.getElementById('bulkEditBtn').addEventListener('click', () => {
            this.showBulkEditModal();
        });

        document.getElementById('closeAddModal').addEventListener('click', () => {
            this.hideAddMaterialModal();
        });

        document.getElementById('closeBulkModal').addEventListener('click', () => {
            this.hideBulkEditModal();
        });

        document.getElementById('cancelAdd').addEventListener('click', () => {
            this.hideAddMaterialModal();
        });

        document.getElementById('cancelBulk').addEventListener('click', () => {
            this.hideBulkEditModal();
        });

        document.getElementById('addMaterialForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.addMaterial();
        });

        document.getElementById('bulkEditForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.bulkEditMaterials();
        });

        document.getElementById('materialCode').addEventListener('input', (e) => {
            this.validateMaterialCode(e.target.value);
        });

        document.getElementById('materialType').addEventListener('change', (e) => {
            this.loadMaterialGroups(e.target.value);
        });

        document.getElementById('materialGroup').addEventListener('change', (e) => {
            this.loadSubcategories(document.getElementById('materialType').value, e.target.value);
        });
    }
    
    renderTree() {
        const container = document.getElementById('hierarchyTree');
        container.innerHTML = '';
        
        if (!this.hierarchyData) {
            container.innerHTML = '<div class="loading"><i class="fas fa-exclamation-triangle"></i> Failed to load data</div>';
            return;
        }
        
        const tree = this.createTreeNode(this.hierarchyData, []);
        container.appendChild(tree);
    }
    
    createTreeNode(data, path, level = 0) {
        const fragment = document.createDocumentFragment();
        
        Object.entries(data).forEach(([key, value]) => {
            const currentPath = [...path, key];
            const node = document.createElement('div');
            node.className = 'tree-node';
            
            const item = document.createElement('div');
            item.className = 'tree-item';
            
            const hasChildren = typeof value === 'object' && !Array.isArray(value);
            const itemCount = this.getItemCount(value);
            
            item.innerHTML = `
                <div class="tree-toggle ${hasChildren ? '' : 'leaf'}">
                    ${hasChildren ? '<i class="fas fa-chevron-right"></i>' : '<i class="fas fa-circle" style="font-size: 6px;"></i>'}
                </div>
                <span class="item-label">${key}</span>
                <span class="item-count">${itemCount}</span>
            `;
            
            item.addEventListener('click', (e) => {
                e.stopPropagation();
                
                if (hasChildren) {
                    this.toggleTreeNode(node, currentPath);
                } else {
                    this.selectNode(item, currentPath);
                    this.loadMaterials(currentPath);
                }
            });
            
            node.appendChild(item);
            
            if (hasChildren) {
                const childrenContainer = document.createElement('div');
                childrenContainer.className = 'tree-children';
                childrenContainer.style.display = 'none';
                node.appendChild(childrenContainer);
            }
            
            fragment.appendChild(node);
        });
        
        return fragment;
    }
    
    getItemCount(data) {
        if (Array.isArray(data)) {
            return data.length;
        } else if (typeof data === 'object') {
            let count = 0;
            Object.values(data).forEach(value => {
                count += this.getItemCount(value);
            });
            return count;
        }
        return 0;
    }
    
    toggleTreeNode(node, path) {
        const item = node.querySelector('.tree-item');
        const toggle = item.querySelector('.tree-toggle');
        const childrenContainer = node.querySelector('.tree-children');
        
        if (childrenContainer.style.display === 'none') {
            if (childrenContainer.children.length === 0) {
                const data = this.getDataAtPath(path);
                const children = this.createTreeNode(data, path);
                childrenContainer.appendChild(children);
            }
            
            childrenContainer.style.display = 'block';
            toggle.classList.add('expanded');
        } else {
            childrenContainer.style.display = 'none';
            toggle.classList.remove('expanded');
        }
    }
    
    getDataAtPath(path) {
        let data = this.hierarchyData;
        for (const segment of path) {
            data = data[segment];
        }
        return data;
    }
    
    selectNode(item, path) {
        document.querySelectorAll('.tree-item.active').forEach(el => {
            el.classList.remove('active');
        });
        
        item.classList.add('active');
        this.currentPath = path;
        
        this.updateBreadcrumb(path);
    }
    
    updateBreadcrumb(path) {
        const breadcrumb = document.getElementById('breadcrumb');
        breadcrumb.style.display = 'block';
        breadcrumb.innerHTML = ['Home', ...path].map(item => 
            `<span class="breadcrumb-item">${item}</span>`
        ).join('');
    }
    
    async loadMaterials(path) {
        try {
            const pathStr = path.join('/');
            const response = await fetch(`/api/materials/${encodeURIComponent(pathStr)}`);
            const data = await response.json();
            
            if (data.materials) {
                this.displayMaterials(data.materials, path[path.length - 1]);
            } else {
                console.error('No materials found');
            }
        } catch (error) {
            console.error('Failed to load materials:', error);
        }
    }
    
    displayMaterials(materials, title) {
        document.getElementById('welcomeScreen').style.display = 'none';
        document.getElementById('searchResults').style.display = 'none';
        
        document.getElementById('contentHeader').style.display = 'flex';
        document.getElementById('tableContainer').style.display = 'flex';
        document.getElementById('exportBtn').style.display = 'inline-flex';
        document.getElementById('bulkEditBtn').style.display = 'inline-flex';
        
        document.getElementById('contentTitle').textContent = title;
        document.getElementById('itemCount').textContent = `${materials.length} items`;
        
        this.currentMaterials = materials;
        
        this.renderTable(materials);
    }
    
    renderTable(materials) {
        const tbody = document.getElementById('materialsTableBody');
        tbody.innerHTML = '';
        
        materials.forEach(material => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td><strong>${material['Material Code']}</strong></td>
                <td>${material['Description']}</td>
                <td>${material['Unit'] || '-'}</td>
                <td>${material['Status'] || '-'}</td>
                <td>${this.formatDate(material['Created On'])}</td>
                <td>${this.formatDate(material['Last Change'])}</td>
            `;
            tbody.appendChild(row);
        });
    }
    
    formatDate(dateStr) {
        if (!dateStr || dateStr === 'None') return '-';
        try {
            const date = new Date(dateStr);
            return date.toLocaleDateString();
        } catch {
            return dateStr;
        }
    }
    
    filterTable(query) {
        const rows = document.querySelectorAll('#materialsTableBody tr');
        const lowerQuery = query.toLowerCase();
        
        rows.forEach(row => {
            const text = row.textContent.toLowerCase();
            row.style.display = text.includes(lowerQuery) ? '' : 'none';
        });
        
        const visibleRows = Array.from(rows).filter(row => row.style.display !== 'none');
        document.getElementById('itemCount').textContent = `${visibleRows.length} items`;
    }
    
    async performSearch(query) {
        try {
            const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
            const data = await response.json();
            this.displaySearchResults(data.results, query);
        } catch (error) {
            console.error('Search failed:', error);
        }
    }
    
    displaySearchResults(results, query) {
        document.getElementById('welcomeScreen').style.display = 'none';
        document.getElementById('contentHeader').style.display = 'none';
        document.getElementById('tableContainer').style.display = 'none';
        
        const searchResults = document.getElementById('searchResults');
        searchResults.style.display = 'block';
        
        const resultsList = document.getElementById('searchResultsList');
        
        if (results.length === 0) {
            resultsList.innerHTML = `<p>No results found for "${query}"</p>`;
            return;
        }
        
        resultsList.innerHTML = results.map(item => `
            <div class="search-result-item">
                <div class="search-result-code">${item['Material Code']}</div>
                <div class="search-result-desc">${item['Description']}</div>
                <div class="search-result-path">${item.path}</div>
            </div>
        `).join('');
    }
    
    clearSearch() {
        document.getElementById('searchResults').style.display = 'none';
        
        if (this.currentPath.length > 0) {
            document.getElementById('contentHeader').style.display = 'flex';
            document.getElementById('tableContainer').style.display = 'flex';
        } else {
            document.getElementById('welcomeScreen').style.display = 'flex';
        }
    }
    
    async exportCurrentView() {
        if (!this.currentPath.length) return;
        
        try {
            const pathStr = this.currentPath.join('/');
            const response = await fetch(`/api/export/${encodeURIComponent(pathStr)}`);
            
            if (response.ok) {
                const blob = await response.blob();
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = response.headers.get('Content-Disposition')?.split('filename=')[1] || 'materials.xlsx';
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                window.URL.revokeObjectURL(url);
            }
        } catch (error) {
            console.error('Export failed:', error);
        }
    }

    async showAddMaterialModal() {
        document.getElementById('addMaterialModal').style.display = 'flex';
        await this.loadHierarchyOptions();
    }

    hideAddMaterialModal() {
        document.getElementById('addMaterialModal').style.display = 'none';
        document.getElementById('addMaterialForm').reset();
        document.getElementById('codeValidation').textContent = '';
    }

    showBulkEditModal() {
        if (!this.currentPath.length) return;
        
        document.getElementById('bulkEditModal').style.display = 'flex';
        document.getElementById('bulkCount').textContent = this.currentMaterials.length;
        document.getElementById('bulkPath').textContent = this.currentPath.join(' → ');
    }

    hideBulkEditModal() {
        document.getElementById('bulkEditModal').style.display = 'none';
        document.getElementById('bulkEditForm').reset();
    }

    async loadHierarchyOptions() {
        try {
            const response = await fetch('/api/hierarchy-options');
            const options = await response.json();
            
            const typeSelect = document.getElementById('materialType');
            typeSelect.innerHTML = '<option value="">Select Type</option>';
            options.material_types.forEach(type => {
                typeSelect.innerHTML += `<option value="${type}">${type}</option>`;
            });
            
            this.hierarchyOptions = options;
        } catch (error) {
            console.error('Failed to load hierarchy options:', error);
        }
    }

    loadMaterialGroups(materialType) {
        const groupSelect = document.getElementById('materialGroup');
        const subcatSelect = document.getElementById('materialSubcategory');
        
        groupSelect.innerHTML = '<option value="">Select Group</option>';
        subcatSelect.innerHTML = '<option value="">Select Subcategory</option>';
        
        if (materialType && this.hierarchyOptions) {
            const groups = this.hierarchyOptions.material_groups[materialType] || [];
            groups.forEach(group => {
                groupSelect.innerHTML += `<option value="${group}">${group}</option>`;
            });
        }
    }

    loadSubcategories(materialType, materialGroup) {
        const subcatSelect = document.getElementById('materialSubcategory');
        subcatSelect.innerHTML = '<option value="">Select Subcategory</option>';
        
        if (materialType && materialGroup && this.hierarchyOptions) {
            const subcats = this.hierarchyOptions.subcategories[materialType]?.[materialGroup] || [];
            subcats.forEach(subcat => {
                subcatSelect.innerHTML += `<option value="${subcat}">${subcat}</option>`;
            });
        }
    }

    async validateMaterialCode(code) {
        const validation = document.getElementById('codeValidation');
        
        if (!code) {
            validation.textContent = '';
            return;
        }
        
        try {
            const response = await fetch('/api/validate-material', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ material_code: code })
            });
            
            const result = await response.json();
            
            if (result.valid) {
                validation.textContent = 'Material code is available';
                validation.className = 'validation-message success';
            } else {
                validation.textContent = result.error;
                validation.className = 'validation-message';
            }
        } catch (error) {
            validation.textContent = 'Validation failed';
            validation.className = 'validation-message';
        }
    }

    async addMaterial() {
        try {
            const formData = {
                material_code: document.getElementById('materialCode').value,
                description: document.getElementById('materialDescription').value,
                material_type: document.getElementById('materialType').value,
                material_group: document.getElementById('materialGroup').value,
                subcategory: document.getElementById('materialSubcategory').value,
                unit: document.getElementById('materialUnit').value,
                status: document.getElementById('materialStatus').value
            };
            
            const response = await fetch('/api/add-material', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });
            
            const result = await response.json();
            
            if (result.success) {
                alert('Material added successfully!');
                this.hideAddMaterialModal();
                await this.loadHierarchy();
                await this.loadStats();
                this.renderTree();
            } else {
                alert('Error: ' + result.error);
            }
        } catch (error) {
            alert('Failed to add material: ' + error.message);
        }
    }

    async bulkEditMaterials() {
        try {
            const updates = {};
            const status = document.getElementById('bulkStatus').value;
            const unit = document.getElementById('bulkUnit').value;
            
            if (status) updates.status = status;
            if (unit) updates.unit = unit;
            
            if (Object.keys(updates).length === 0) {
                alert('Please select at least one field to update');
                return;
            }
            
            const response = await fetch('/api/bulk-edit', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    path: this.currentPath.join('/'),
                    updates: updates
                })
            });
            
            const result = await response.json();
            
            if (result.success) {
                alert(`Successfully updated ${result.materials_affected} materials`);
                this.hideBulkEditModal();
                await this.loadHierarchy();
                this.loadMaterials(this.currentPath);
            } else {
                alert('Error: ' + result.error);
            }
        } catch (error) {
            alert('Failed to update materials: ' + error.message);
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new MaterialExplorer();
});