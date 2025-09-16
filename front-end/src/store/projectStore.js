import { create } from "zustand";
import { loadProjectFromFile, exportProjectToXml } from "../utils/xmlParser";

export const useProjectStore = create((set, get) => ({
  // État
  currentProject: null,
  projects: [],
  isModified: false,
  isLoading: false,
  loadError: null,

  // Actions
  createProject: (projectData) => {
    const newProject = {
      ...projectData,
      id: Date.now(),
      createdAt: new Date().toISOString(),
      blocks: [],
      applications: [],
    };
    set({
      currentProject: newProject,
      isModified: false,
    });
  },

  setCurrentProject: (project) =>
    set({
      currentProject: project,
      isModified: false,
    }),

  setModified: () => set({ isModified: true }),

  resetModified: () => set({ isModified: false }),

  // Load project from XML file
  loadProjectFromXml: async (file) => {
    set({ isLoading: true, loadError: null });
    
    try {
      const projectData = await loadProjectFromFile(file);
      
      // Create a complete project object
      const loadedProject = {
        id: Date.now(),
        ...projectData.metadata,
        blocks: projectData.blocks || [],
        applications: projectData.applications || [],
        loadedAt: projectData.loadedAt,
        originalFilename: file.name
      };

      set({
        currentProject: loadedProject,
        isModified: false,
        isLoading: false,
        loadError: null
      });

      return loadedProject;
    } catch (error) {
      console.error("Error loading project:", error);
      set({
        isLoading: false,
        loadError: error.message
      });
      throw error;
    }
  },

  // Export current project to XML
  exportCurrentProject: () => {
    const { currentProject } = get();
    if (!currentProject) {
      throw new Error("No current project to export");
    }

    const projectData = {
      metadata: {
        name: currentProject.name,
        description: currentProject.description,
        version: currentProject.version,
        created: currentProject.created,
        lastModified: new Date().toISOString(),
        author: currentProject.author,
        domain: currentProject.domain
      },
      blocks: currentProject.blocks,
      applications: currentProject.applications
    };

    return exportProjectToXml(projectData);
  },

  // Clear load error
  clearLoadError: () => set({ loadError: null }),

  // Get loading state
  getLoadingState: () => {
    const state = get();
    return {
      isLoading: state.isLoading,
      error: state.loadError
    };
  }
}));
