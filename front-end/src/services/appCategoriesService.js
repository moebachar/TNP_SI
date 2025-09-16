/**
 * Service to fetch application categories from backend
 */

const API_BASE_URL = 'http://localhost:5000';

export class AppCategoriesService {
  static async fetchCategories() {
    try {
      const response = await fetch(`${API_BASE_URL}/api/app-categories`);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const result = await response.json();
      
      if (result.success) {
        console.log('✅ Categories loaded:', result.message);
        return result.data;
      } else {
        throw new Error(result.message || 'Failed to fetch categories');
      }
    } catch (error) {
      console.error('❌ Error fetching categories:', error);
      throw error;
    }
  }
  
  static async healthCheck() {
    try {
      const response = await fetch(`${API_BASE_URL}/api/health`);
      const result = await response.json();
      return result.status === 'healthy';
    } catch (error) {
      console.error('❌ Health check failed:', error);
      return false;
    }
  }
}

export default AppCategoriesService;