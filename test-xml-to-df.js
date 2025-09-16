// Test simulation for XML to DataFrames conversion
// Raw output without formatting

const xmlContent = `<?xml version="1.0" encoding="UTF-8"?>
<posProject>
  <metadata>
    <name>Système d'Information Universitaire - Campus Numérique (Données API Enrichies)</name>
    <description>Architecture complète du système d'information d'un établissement d'enseignement supérieur français, incluant la gestion académique, administrative, financière et les services numériques avec données API complètes.</description>
    <version>3.0</version>
    <created>2025-01-15T09:00:00.000Z</created>
    <lastModified>2025-09-11T12:59:42.716Z</lastModified>
    <author>Architecture SI - DSI Université (Données API Enrichies)</author>
    <domain>educational</domain>
  </metadata>
  <applications>
    <application id="app-1" name="Apogée" color="#1890ff" description="Gestion complète de la scolarité universitaire">
      <columns>
        <column name="type_application" value="Application"/>
        <column name="architecture" value="Web"/>
        <column name="environnement" value="Production"/>
        <column name="technologie" value="Web"/>
        <column name="secteur_utilisation" value="Général"/>
        <column name="base_donnees" value="Unknown"/>
        <column name="protocoles_supportes" value="HTTP"/>
        <column name="formats_donnees_supportes" value="JSON"/>
        <column name="fonction" value="Business Core"/>
      </columns>
    </application>
    <application id="app-2" name="SIFAC" color="#52c41a" description="Système d'Information Financier et Comptable">
      <columns>
        <column name="type_application" value="Application"/>
        <column name="architecture" value="Web"/>
        <column name="environnement" value="Production"/>
        <column name="technologie" value="Web"/>
        <column name="secteur_utilisation" value="Général"/>
        <column name="base_donnees" value="Unknown"/>
        <column name="protocoles_supportes" value="HTTP"/>
        <column name="formats_donnees_supportes" value="JSON"/>
        <column name="fonction" value="Business Support"/>
      </columns>
    </application>
    <application id="app-3" name="MOODLE" color="#fa8c16" description="Plateforme d'apprentissage en ligne">
      <columns>
        <column name="type_application" value="Application"/>
        <column name="architecture" value="Web"/>
        <column name="environnement" value="Production"/>
        <column name="technologie" value="Web"/>
        <column name="secteur_utilisation" value="Général"/>
        <column name="base_donnees" value="Unknown"/>
        <column name="protocoles_supportes" value="HTTP"/>
        <column name="formats_donnees_supportes" value="JSON"/>
        <column name="fonction" value="Business Core"/>
      </columns>
    </application>
  </applications>
  <interconnections>
    <connection id="conn-1" from="app-1" to="app-2" type="authentication" description="Authentification SSO"/>
    <connection id="conn-2" from="app-2" to="app-3" type="data_sync" description="Synchronisation données"/>
  </interconnections>
  <manualLinks>
    <link id="manual-link-1" source="Apogée" target="SIFAC" weight="0.8" description="Intégration financière étudiants" manual="true" createdAt="2025-09-11T15:00:00.000Z"/>
    <link id="manual-link-2" source="MOODLE" target="Talend" weight="0.6" description="ETL données pédagogiques" manual="true" createdAt="2025-09-11T15:01:00.000Z"/>
    <link id="link-1757595599411" source="ADE" target="ALMA" weight="0.188" description="" manual="true" createdAt="2025-09-11T12:59:59.411Z"/>
  </manualLinks>
</posProject>`;

// Simulate DOMParser
const DOMParser = require('xmldom').DOMParser;

// Simulate the function
function convertXMLToDataFrames(xmlContent) {
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(xmlContent, 'text/xml');
  
  // Extract applications
  const apps = [];
  const appNodes = xmlDoc.getElementsByTagName('application');
  
  for (let i = 0; i < appNodes.length; i++) {
    const appNode = appNodes[i];
    const application = {
      nom_application: appNode.getAttribute('name'),
      id: appNode.getAttribute('id'),
      color: appNode.getAttribute('color'),
      description: appNode.getAttribute('description'),
    };
    
    const columnsNode = appNode.getElementsByTagName('columns')[0];
    if (columnsNode) {
      const columnNodes = columnsNode.getElementsByTagName('column');
      for (let j = 0; j < columnNodes.length; j++) {
        const columnNode = columnNodes[j];
        const columnName = columnNode.getAttribute('name');
        const columnValue = columnNode.getAttribute('value');
        if (columnName && columnValue) {
          application[columnName] = columnValue;
        }
      }
    }
    
    // Fill defaults
    application.type_application = application.type_application || 'Application';
    application.architecture = application.architecture || 'Web';
    application.environnement = application.environnement || 'Production';
    application.technologie = application.technologie || 'Web';
    application.base_donnees = application.base_donnees || 'Unknown';
    application.protocoles_supportes = application.protocoles_supportes || 'HTTP';
    application.formats_donnees_supportes = application.formats_donnees_supportes || 'JSON';
    application.secteur_utilisation = application.secteur_utilisation || 'Général';
    application.fonction = application.fonction || 'General';
    application.description_complete = application.description_complete || application.description || '';
    application.fonctionnalites_principales = application.fonctionnalites_principales || 'Standard functionality';
    application.target_users = application.target_users || 'Users';
    application.license_type = application.license_type || 'Unknown';
    application.integration_capabilities = application.integration_capabilities || 'Standard';
    application.sous_domaine = application.sous_domaine || 'General';
    application.mood = application.mood || 'business_enterprise';
    
    apps.push(application);
  }
  
  // Extract links
  const links = [];
  
  // Interconnections
  const connectionNodes = xmlDoc.getElementsByTagName('connection');
  for (let i = 0; i < connectionNodes.length; i++) {
    const connectionNode = connectionNodes[i];
    const link = {
      source: connectionNode.getAttribute('from'),
      target: connectionNode.getAttribute('to'),
      weight: parseFloat(connectionNode.getAttribute('weight')) || 0.5,
      type: 'interconnection',
      description: connectionNode.getAttribute('description') || ''
    };
    if (link.source && link.target) {
      links.push(link);
    }
  }
  
  // Manual links
  const manualLinksNode = xmlDoc.getElementsByTagName('manualLinks')[0];
  if (manualLinksNode) {
    const linkNodes = manualLinksNode.getElementsByTagName('link');
    for (let i = 0; i < linkNodes.length; i++) {
      const linkNode = linkNodes[i];
      const link = {
        source: linkNode.getAttribute('source'),
        target: linkNode.getAttribute('target'),
        weight: parseFloat(linkNode.getAttribute('weight')) || 0.5,
        type: 'manual',
        description: linkNode.getAttribute('description') || '',
        manual: linkNode.getAttribute('manual') === 'true',
        createdAt: linkNode.getAttribute('createdAt')
      };
      if (link.source && link.target) {
        links.push(link);
      }
    }
  }
  
  // Analyze completeness
  const requiredColumns = [
    'nom_application', 'type_application', 'architecture', 'environnement',
    'technologie', 'base_donnees', 'protocoles_supportes',
    'formats_donnees_supportes', 'secteur_utilisation', 'fonction'
  ];
  
  let missingColumns = [];
  let providedFields = 0;
  let totalFields = requiredColumns.length;
  
  if (apps.length > 0) {
    const sampleApp = apps[0];
    requiredColumns.forEach(column => {
      if (sampleApp[column] && sampleApp[column] !== 'Unknown' && 
          sampleApp[column] !== 'HTTP' && sampleApp[column] !== 'JSON' &&
          sampleApp[column] !== 'Général' && sampleApp[column] !== 'General') {
        providedFields++;
      } else {
        missingColumns.push(column);
      }
    });
  }
  
  const completenessPercentage = Math.round((providedFields / totalFields) * 100);
  
  return {
    apps: apps,
    links: links,
    metadata: {
      source: 'XML Import',
      timestamp: new Date().toISOString(),
      dataCompleteness: {
        completenessPercentage: completenessPercentage,
        missingColumns: missingColumns,
        warnings: missingColumns.length > 0 ? [`Missing ${missingColumns.length} columns with defaults used`] : []
      }
    }
  };
}

// Execute test with full XML content
try {
  console.log('🧪 Starting XML to DataFrames test with current XML...\n');
  console.log('📁 XML content loaded');
  console.log('📊 XML content length:', xmlContent.length, 'characters\n');

  const result = convertXMLToDataFrames(xmlContent);
  
  console.log('\n' + '='.repeat(60));
  console.log('📋 XML TO DATAFRAMES TEST RESULTS');
  console.log('='.repeat(60));
  
  console.log('\n🏢 Applications:', result.apps.length);
  console.log('🔗 Total Links:', result.links.length);
  console.log('   - Manual Links:', result.links.filter(l => l.type === 'manual').length);
  console.log('   - Interconnections:', result.links.filter(l => l.type === 'interconnection').length);
  console.log('📊 Data Completeness:', result.metadata.dataCompleteness.completenessPercentage + '%');
  
  const manualLinks = result.links.filter(l => l.type === 'manual');
  if (manualLinks.length > 0) {
    console.log('\n🔧 Manual Links Found:');
    manualLinks.forEach((link, i) => {
      console.log(`   ${i+1}. ${link.source} → ${link.target} (weight: ${link.weight})`);
      if (link.description) console.log(`      Description: ${link.description}`);
    });
  }
  
  console.log('\n📱 Sample Applications (first 3):');
  result.apps.slice(0, 3).forEach((app, i) => {
    console.log(`\n   ${i+1}. ${app.nom_application}`);
    console.log(`      Function: ${app.fonction}`);
    console.log(`      Technology: ${app.technologie}`);
    console.log(`      Database: ${app.base_donnees}`);
  });
  
  if (result.metadata.dataCompleteness.warnings.length > 0) {
    console.log('\n⚠️  Warnings:');
    result.metadata.dataCompleteness.warnings.forEach(warning => {
      console.log(`   - ${warning}`);
    });
  }
  
  console.log('\n✅ Test completed successfully!');
  console.log('📦 Full apps result (first app):');
  console.log(JSON.stringify(result.apps[0], null, 2));
  console.log('\n📦 Full links result (first 3):');
  console.log(JSON.stringify(result.links.slice(0, 3), null, 2));
  
} catch (error) {
  console.error('❌ XML to DataFrames test failed:', error.message);
}