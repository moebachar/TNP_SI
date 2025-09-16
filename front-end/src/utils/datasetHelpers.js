// Dataset helper functions for extracting unique values and suggestions

/**
 * Extract unique sous_domaine values from applications dataset
 * @param {Array} applications - Array of application objects from dataset
 * @returns {Array} Array of unique sous_domaine values
 */
export const getUniqueSousDomaineValues = (applications) => {
  console.log('🔍 getUniqueSousDomaineValues called with:', applications?.length, 'applications');
  
  if (!applications || !Array.isArray(applications)) {
    console.log('❌ No applications or not array');
    return [];
  }

  const sousDomaineSet = new Set();
  let foundCount = 0;
  
  applications.forEach((app, index) => {
    // Check all possible field names for sous_domaine
    const sousDomaineField = app.sous_domaine || app.sousDomaine || app['sous-domaine'] || app.subDomain;
    
    if (index === 0) {
      console.log('🔍 First app keys:', Object.keys(app));
      console.log('🔍 Looking for sous_domaine field, found:', sousDomaineField);
      console.log('🔍 Full first application:', app);
    }
    
    if (sousDomaineField && sousDomaineField.trim() !== '') {
      foundCount++;
      // Handle multiple sous_domaines separated by pipes or commas
      const sousDomaineValues = sousDomaineField
        .split(/[|,;]/)
        .map(val => val.trim())
        .filter(val => val !== '');
      
      sousDomaineValues.forEach(val => sousDomaineSet.add(val));
    }
  });

  const result = Array.from(sousDomaineSet).sort();
  console.log('🔍 Found sous_domaine values in', foundCount, 'applications, unique values:', result.length);
  
  return result;
};

/**
 * Extract unique fonction values from applications dataset
 * @param {Array} applications - Array of application objects from dataset
 * @returns {Array} Array of unique fonction values
 */
export const getUniqueFonctionValues = (applications) => {
  console.log('🔍 getUniqueFonctionValues called with:', applications?.length, 'applications');
  
  if (!applications || !Array.isArray(applications)) {
    console.log('❌ No applications or not array');
    return [];
  }

  const fonctionSet = new Set();
  let foundCount = 0;
  
  applications.forEach((app, index) => {
    // The dataset has a 'fonction' field with 55 unique values
    const fonctionField = app.fonction;
    
    if (index === 0) {
      console.log('🔍 First app keys:', Object.keys(app));
      console.log('🔍 Looking for fonction field, found:', fonctionField);
      console.log('🔍 Sample fonction value:', fonctionField);
    }
    
    if (fonctionField && typeof fonctionField === 'string' && fonctionField.trim() !== '') {
      foundCount++;
      // The fonction field contains single values or values separated by pipes
      const fonctionValues = fonctionField
        .split(/[|,;]/)
        .map(val => val.trim())
        .filter(val => val !== '');
      
      fonctionValues.forEach(val => fonctionSet.add(val));
    }
  });

  const result = Array.from(fonctionSet).sort();
  console.log('🔍 Found fonction values in', foundCount, 'applications, unique values:', result.length);
  
  return result;
};

/**
 * Filter suggestions based on user input
 * @param {Array} suggestions - Array of suggestion strings
 * @param {string} input - User input to filter by
 * @returns {Array} Filtered suggestions
 */
export const filterSuggestions = (suggestions, input) => {
  if (!input || input.trim() === '') {
    return suggestions.slice(0, 10); // Return first 10 suggestions
  }

  const inputLower = input.toLowerCase();
  return suggestions
    .filter(suggestion => 
      suggestion.toLowerCase().includes(inputLower)
    )
    .slice(0, 10); // Limit to 10 results for performance
};

/**
 * Extract applications by sous_domaine
 * @param {Array} applications - Array of application objects
 * @param {string} sousDomaine - Sous domaine to filter by
 * @returns {Array} Applications in the specified sous_domaine
 */
export const getApplicationsBySousDomaine = (applications, sousDomaine) => {
  if (!applications || !Array.isArray(applications) || !sousDomaine) {
    return [];
  }

  return applications.filter(app => {
    if (!app.sous_domaine) return false;
    
    const sousDomaineValues = app.sous_domaine
      .split(/[|,;]/)
      .map(val => val.trim())
      .filter(val => val !== '');
    
    return sousDomaineValues.some(val => 
      val.toLowerCase() === sousDomaine.toLowerCase()
    );
  });
};

/**
 * Extract applications by fonction
 * @param {Array} applications - Array of application objects
 * @param {string} fonction - Fonction to filter by
 * @returns {Array} Applications with the specified fonction
 */
export const getApplicationsByFonction = (applications, fonction) => {
  if (!applications || !Array.isArray(applications) || !fonction) {
    return [];
  }

  return applications.filter(app => {
    if (!app.fonction) return false;
    
    const fonctionValues = app.fonction
      .split(/[|,;]/)
      .map(val => val.trim())
      .filter(val => val !== '');
    
    return fonctionValues.some(val => 
      val.toLowerCase() === fonction.toLowerCase()
    );
  });
};

/**
 * Extract unique application names from applications dataset
 * @param {Array} applications - Array of application objects from dataset
 * @returns {Array} Array of unique application names
 */
export const getUniqueApplicationNames = (applications) => {
  console.log('🔍 getUniqueApplicationNames called with:', applications?.length, 'applications');
  
  if (!applications || !Array.isArray(applications)) {
    console.log('❌ No applications or not array');
    return [];
  }

  const appNameSet = new Set();
  let foundCount = 0;
  
  applications.forEach((app, index) => {
    if (index === 0) {
      console.log('🔍 First app keys:', Object.keys(app));
      console.log('🔍 Looking for nom_application field, found:', app.nom_application);
      console.log('🔍 Full first application:', app);
    }
    
    if (app.nom_application && app.nom_application.trim() !== '') {
      foundCount++;
      appNameSet.add(app.nom_application.trim());
    }
  });

  const result = Array.from(appNameSet).sort();
  console.log('🔍 Found application names in', foundCount, 'applications, unique names:', result.length);
  
  return result;
};