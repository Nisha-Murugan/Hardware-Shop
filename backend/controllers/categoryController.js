const db = require('../config/db');
const { getSuggestedSpecs } = require('../config/categorySpecs');

async function getAllCategories(req, res) {
  try {
    const [results] = await db.query(
      `SELECT id, category_name AS categoryName, description, status, created_at AS createdAt
       FROM categories ORDER BY category_name`
    );
    res.json(results);
  } catch (err) {
    console.error('Get categories error:', err);
    res.status(500).json({ message: 'Error fetching categories', error: err });
  }
}

async function createCategory(req, res) {
  const { categoryName, categoryCode, description, status } = req.body;

  try {
    const [result] = await db.query(
      'INSERT INTO categories (category_name, description, status) VALUES (?, ?, ?)',
      [categoryName, description || '', status || 'Active']
    );
    res.status(201).json({ message: 'Category added successfully', categoryId: result.insertId });
  } catch (err) {
    console.error('Create category error:', err);
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Category name or code already exists' });
    }
    res.status(500).json({ message: 'Failed to create category', error: err });
  }
}

async function updateCategory(req, res) {
  const { id } = req.params;
  const { categoryName, categoryCode, description, status } = req.body;

  try {
    const [result] = await db.query(
      'UPDATE categories SET category_name = ?, description = ?, status = ? WHERE id = ?',
      [categoryName, description || '', status || 'Active', id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Category not found' });
    }
    res.json({ message: 'Category updated successfully' });
  } catch (err) {
    console.error('Update category error:', err);
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Category name or code already exists' });
    }
    res.status(500).json({ message: 'Failed to update category', error: err });
  }
}

async function deleteCategory(req, res) {
  const { id } = req.params;

  try {
    const [result] = await db.query('DELETE FROM categories WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Category not found' });
    }
    res.json({ message: 'Category deleted successfully' });
  } catch (err) {
    console.error('Delete category error:', err);
    res.status(500).json({ message: 'Failed to delete category', error: err });
  }
}

async function getSubCategories(req, res) {
  try {
    const { categoryId } = req.query;
    let query = `SELECT
        id,
        category_id AS categoryId,
        sub_category_name AS subCategoryName,
        description,
        status,
        created_at AS createdAt
      FROM sub_categories`;
    const params = [];

    if (categoryId) {
      query += ' WHERE category_id = ?';
      params.push(categoryId);
    }
    query += ' ORDER BY sub_category_name';

    const [results] = await db.query(query, params);
    res.json(results);
  } catch (err) {
    console.error('Get sub categories error:', err);
    res.status(500).json({ message: 'Error fetching sub categories', error: err });
  }
}

async function createSubCategory(req, res) {
  const { categoryId, subCategoryName, description, status } = req.body;

  try {
    const [result] = await db.query(
      'INSERT INTO sub_categories (category_id, sub_category_name, description, status) VALUES (?, ?, ?, ?)',
      [categoryId, subCategoryName, description || '', status || 'Active']
    );
    res.status(201).json({ message: 'Sub category added successfully', subCategoryId: result.insertId });
  } catch (err) {
    console.error('Create sub category error:', err);
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Sub category already exists for this category' });
    }
    res.status(500).json({ message: 'Failed to create sub category', error: err });
  }
}

async function updateSubCategory(req, res) {
  const { id } = req.params;
  const { categoryId, subCategoryName, description, status } = req.body;

  try {
    const [result] = await db.query(
      'UPDATE sub_categories SET category_id = ?, sub_category_name = ?, description = ?, status = ? WHERE id = ?',
      [categoryId, subCategoryName, description || '', status || 'Active', id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Sub category not found' });
    }
    res.json({ message: 'Sub category updated successfully' });
  } catch (err) {
    console.error('Update sub category error:', err);
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Sub category already exists for this category' });
    }
    res.status(500).json({ message: 'Failed to update sub category', error: err });
  }
}

async function deleteSubCategory(req, res) {
  const { id } = req.params;

  try {
    const [result] = await db.query('DELETE FROM sub_categories WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Sub category not found' });
    }
    res.json({ message: 'Sub category deleted successfully' });
  } catch (err) {
    console.error('Delete sub category error:', err);
    res.status(500).json({ message: 'Failed to delete sub category', error: err });
  }
}

async function getCategorySuggestedSpecs(req, res) {
  try {
    const { id } = req.params;
    const [rows] = await db.query(
      'SELECT category_name AS categoryName FROM categories WHERE id = ?',
      [id]
    );

    if (!rows.length) {
      return res.status(404).json({ message: 'Category not found' });
    }

    const specs = getSuggestedSpecs(rows[0].categoryName);
    res.json({ categoryName: rows[0].categoryName, specs });
  } catch (err) {
    console.error('Get suggested specs error:', err);
    res.status(500).json({ message: 'Error fetching suggested specs', error: err });
  }
}

module.exports = {
  getAllCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  getSubCategories,
  createSubCategory,
  updateSubCategory,
  deleteSubCategory,
  getCategorySuggestedSpecs
};