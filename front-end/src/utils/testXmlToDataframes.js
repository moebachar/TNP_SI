/**
 * Test script for XML to DataFrames conversion
 * This script tests the convertXMLToDataFrames function with the complete SI university XML
 */

import { convertXMLToDataFrames, getSampleDataFrameStructure } from './xmlToDataframes.js';

/**
 * Test the XML to DataFrames conversion with the complete university SI XML
 */
export const testXmlToDataframesConversion = async () => {
  console.log('🧪 Starting XML to DataFrames test...\n');

  try {
    // Read the XML file content
    const response = await fetch('/src/assets/complete-si-university.xml');
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const xmlContent = await response.text();
    
    console.log('📁 XML file loaded successfully');
    console.log(`📊 XML content length: ${xmlContent.length} characters\n`);

    // Convert XML to DataFrames
    console.log('🔄 Converting XML to DataFrames...');
    const result = convertXMLToDataFrames(xmlContent);
    
    console.log('\n' + '='.repeat(60));
    console.log('📋 CONVERSION RESULTS SUMMARY');
    console.log('='.repeat(60));
    
    // Applications DataFrame results
    console.log('\n🏢 APPLICATIONS DATAFRAME:');
    console.log(`   Total applications: ${result.apps.length}`);
    console.log(`   Data completeness: ${result.metadata.dataCompleteness.completenessPercentage}%`);
    console.log(`   Missing columns: ${result.metadata.dataCompleteness.missingColumns.length > 0 
      ? result.metadata.dataCompleteness.missingColumns.join(', ') 
      : 'None'}`);
    
    if (result.metadata.dataCompleteness.warnings.length > 0) {
      console.log('\n⚠️  WARNINGS:');
      result.metadata.dataCompleteness.warnings.forEach(warning => {
        console.log(`   - ${warning}`);
      });
    }

    // Links DataFrame results  
    console.log('\n🔗 LINKS DATAFRAME:');
    console.log(`   Total links: ${result.links.length}`);
    
    // Count link types
    const interconnectionLinks = result.links.filter(link => link.type === 'interconnection');
    const manualLinks = result.links.filter(link => link.type === 'manual');
    console.log(`   - Interconnection links: ${interconnectionLinks.length}`);
    console.log(`   - Manual links: ${manualLinks.length}`);

    // Sample applications (first 3)
    console.log('\n📱 SAMPLE APPLICATIONS (first 3):');
    result.apps.slice(0, 3).forEach((app, index) => {
      console.log(`\n   ${index + 1}. ${app.nom_application} (${app.id})`);
      console.log(`      Type: ${app.type_application}`);
      console.log(`      Architecture: ${app.architecture}`);
      console.log(`      Environment: ${app.environnement}`);
      console.log(`      Technology: ${app.technologie}`);
      console.log(`      Function: ${app.fonction}`);
      console.log(`      Database: ${app.base_donnees}`);
    });

    // Sample links (first 5)
    console.log('\n🔗 SAMPLE LINKS (first 5):');
    result.links.slice(0, 5).forEach((link, index) => {
      console.log(`   ${index + 1}. ${link.source} → ${link.target}`);
      console.log(`      Weight: ${link.weight}`);
      console.log(`      Type: ${link.type}`);
      console.log(`      Description: ${link.description || 'N/A'}`);
    });

    // Manual links specifically
    if (manualLinks.length > 0) {
      console.log('\n🔧 MANUAL LINKS DETAILS:');
      manualLinks.forEach((link, index) => {
        console.log(`   ${index + 1}. ${link.source} → ${link.target}`);
        console.log(`      Weight: ${link.weight}`);
        console.log(`      Description: ${link.description || 'N/A'}`);
        console.log(`      Created: ${link.createdAt || 'N/A'}`);
      });
    }

    // Detailed column analysis
    console.log('\n📊 DETAILED COLUMN ANALYSIS:');
    const sampleApp = result.apps[0];
    const allColumns = Object.keys(sampleApp);
    const requiredColumns = [
      'nom_application', 'type_application', 'architecture', 'environnement',
      'technologie', 'base_donnees', 'protocoles_supportes',
      'formats_donnees_supportes', 'secteur_utilisation', 'fonction'
    ];
    
    console.log(`   Total columns in apps: ${allColumns.length}`);
    console.log(`   Required columns: ${requiredColumns.length}`);
    console.log(`   Present required columns: ${requiredColumns.filter(col => allColumns.includes(col)).length}`);
    
    console.log('\n   Column presence check:');
    requiredColumns.forEach(col => {
      const value = sampleApp[col];
      const hasRealValue = value && value !== 'Unknown' && value !== 'General' && value !== 'Général';
      console.log(`   - ${col}: ${hasRealValue ? '✅ ' + value : '❌ ' + (value || 'Missing')}`);
    });

    console.log('\n' + '='.repeat(60));
    console.log('✅ Test completed successfully!');
    console.log('='.repeat(60));

    return result;

  } catch (error) {
    console.error('\n❌ Test failed:', error.message);
    console.error('Stack:', error.stack);
    throw error;
  }
};

/**
 * Show expected structure for reference
 */
export const showExpectedStructure = () => {
  console.log('\n📋 EXPECTED DATAFRAME STRUCTURE:');
  console.log('='.repeat(50));
  
  const structure = getSampleDataFrameStructure();
  
  console.log('\n🏢 Apps DataFrame:');
  console.log('Required columns:', structure.apps.required_columns.join(', '));
  console.log('\nSample app:');
  Object.entries(structure.apps.sample).forEach(([key, value]) => {
    console.log(`  ${key}: ${value}`);
  });
  
  console.log('\n🔗 Links DataFrame:');
  console.log('Required columns:', structure.links.required_columns.join(', '));
  console.log('\nSample link:');
  Object.entries(structure.links.sample).forEach(([key, value]) => {
    console.log(`  ${key}: ${value}`);
  });
};

// Add to window for console testing
if (typeof window !== 'undefined') {
  window.testXmlToDataframes = testXmlToDataframesConversion;
  window.showExpectedStructure = showExpectedStructure;
}