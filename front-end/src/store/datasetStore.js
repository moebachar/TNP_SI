import { create } from "zustand";
import apiService from "../services/apiService";

export const useDatasetStore = create((set, get) => ({
  // State
  datasets: null,
  applications: [],
  links: [],
  isLoading: false,
  error: null,
  lastUpdated: null,
  backendStatus: 'unknown', // unknown, online, offline
  
  // Analysis results
  complianceReport: null,
  isGeneratingCompliance: false,

  // Actions
  setLoading: (loading) => set({ isLoading: loading }),
  
  setError: (error) => set({ error }),
  
  clearError: () => set({ error: null }),

  // Analysis actions
  setComplianceReport: (complianceReport) => set({ complianceReport }),
  clearComplianceReport: () => set({ complianceReport: null }),
  setGeneratingCompliance: (isGenerating) => set({ isGeneratingCompliance: isGenerating }),

  // Check backend health
  checkBackendHealth: async () => {
    try {
      const health = await apiService.healthCheck();
      set({ 
        backendStatus: 'online',
        error: null 
      });
      return health;
    } catch (error) {
      set({ 
        backendStatus: 'offline',
        error: `Backend not available: ${error.message}` 
      });
      throw error;
    }
  },

  // Load complete datasets from backend
  loadDatasets: async () => {
    const state = get();
    
    set({ isLoading: true, error: null });
    
    try {
      // First check if backend is healthy
      await state.checkBackendHealth();
      
      // Then load datasets
      const response = await apiService.getDatasets();
      
      if (response.status === 'success') {
        set({
          datasets: response.data,
          applications: response.data.applications.data || [],
          links: response.data.links.data || [],
          lastUpdated: new Date(),
          isLoading: false,
          error: null,
          backendStatus: 'online'
        });
        
        console.log('✅ Datasets loaded successfully:', {
          applications: response.data.applications.count,
          links: response.data.links.count
        });
        
        return response.data;
      } else {
        throw new Error('Failed to load datasets from backend');
      }
    } catch (error) {
      set({
        isLoading: false,
        error: error.message,
        backendStatus: 'offline'
      });
      
      console.error('❌ Failed to load datasets:', error);
      throw error;
    }
  },

  // Load applications only
  loadApplications: async () => {
    set({ isLoading: true, error: null });
    
    try {
      const response = await apiService.getApplications();
      
      if (response.status === 'success') {
        set({
          applications: response.data.applications || [],
          lastUpdated: new Date(),
          isLoading: false,
          error: null,
          backendStatus: 'online'
        });
        
        return response.data.applications;
      } else {
        throw new Error('Failed to load applications from backend');
      }
    } catch (error) {
      set({
        isLoading: false,
        error: error.message,
        backendStatus: 'offline'
      });
      throw error;
    }
  },

  // Load links only
  loadLinks: async () => {
    set({ isLoading: true, error: null });
    
    try {
      const response = await apiService.getLinks();
      
      if (response.status === 'success') {
        set({
          links: response.data.links || [],
          lastUpdated: new Date(),
          isLoading: false,
          error: null,
          backendStatus: 'online'
        });
        
        return response.data.links;
      } else {
        throw new Error('Failed to load links from backend');
      }
    } catch (error) {
      set({
        isLoading: false,
        error: error.message,
        backendStatus: 'offline'
      });
      throw error;
    }
  },

  // Refresh datasets
  refreshDatasets: async () => {
    console.log('🔄 Refreshing datasets...');
    return get().loadDatasets();
  },

  // Get application by name
  getApplicationByName: (name) => {
    const state = get();
    return state.applications.find(app => 
      app.nom_application && app.nom_application.toLowerCase() === name.toLowerCase()
    );
  },

  // Get applications by technology
  getApplicationsByTechnology: (technology) => {
    const state = get();
    return state.applications.filter(app => 
      app.technologie && app.technologie.toLowerCase().includes(technology.toLowerCase())
    );
  },

  // Get applications by sector
  getApplicationsBySector: (sector) => {
    const state = get();
    return state.applications.filter(app => 
      app.secteur_utilisation && app.secteur_utilisation.toLowerCase().includes(sector.toLowerCase())
    );
  },

  // Get links for a specific application
  getLinksForApplication: (appName) => {
    const state = get();
    return state.links.filter(link => 
      link.source === appName || link.target === appName
    );
  },

  // Get dataset statistics
  getDatasetStats: () => {
    const state = get();
    return {
      totalApplications: state.applications.length,
      totalLinks: state.links.length,
      lastUpdated: state.lastUpdated,
      backendStatus: state.backendStatus,
      isLoading: state.isLoading,
      hasError: !!state.error
    };
  }
}));