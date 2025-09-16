/**
 * Browser-compatible test for XML to DataFrames converter
 */

import { convertXMLToDataFrames, getSampleDataFrameStructure } from './xmlToDataframes.js';

/**
 * Test the XML conversion with sample XML content
 */
export const testXmlConversionBrowser = async () => {
  console.log('🧪 Testing XML to DataFrames conversion (Browser)...\n');
  
  // Sample XML content based on the university system structure
  const sampleXmlContent = `<?xml version="1.0" encoding="UTF-8"?>
<posProject>
  <metadata>
    <name>Test SI System</name>
    <description>Test system for conversion</description>
    <version>3.0</version>
    <created>2025-01-15T09:00:00.000Z</created>
    <lastModified>2025-09-10T20:07:54.491Z</lastModified>
    <author>Test</author>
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
      </columns>
    </application>
    <application id="app-2" name="SIFAC" color="#52c41a" description="Système d'Information Financier et Comptable">
      <columns>
        <column name="type_application" value="Application"/>
        <column name="architecture" value="Web"/>
        <column name="environnement" value="Production"/>
        <column name="technologie" value="Web"/>
        <column name="secteur_utilisation" value="Général"/>
      </columns>
    </application>
  </applications>

  <manualLinks>
    <link id="link-1" source="Apogée" target="SIFAC" weight="0.7" description="Integration link" manual="true" createdAt="2025-01-15T10:00:00.000Z"/>
  </manualLinks>
</posProject>`;

  try {
    // Convert XML to dataframes
    const result = convertXMLToDataFrames(sampleXmlContent);
    
    console.log('📊 CONVERSION RESULTS:');
    console.log('=====================');
    console.log(`Applications: ${result.apps.length}`);
    console.log(`Links: ${result.links.length}`);
    console.log(`Data Completeness: ${result.metadata.dataCompleteness.completenessPercentage}%`);
    
    // Show data completeness analysis
    const completeness = result.metadata.dataCompleteness;
    console.log('\n🔍 DATA COMPLETENESS ANALYSIS:');
    console.log('==============================');
    console.log(`Missing Columns: ${completeness.missingColumns.join(', ')}`);
    console.log(`Critical Missing: ${completeness.criticalMissingColumns.join(', ')}`);
    console.log(`Provided Columns: ${completeness.providedColumns.join(', ')}`);
    
    if (completeness.warnings.length > 0) {
      console.log('\n⚠️  WARNINGS:');
      completeness.warnings.forEach(warning => {
        console.log(`   - ${warning}`);
      });
    }
    
    // Show sample application data
    if (result.apps.length > 0) {
      console.log('\n📱 SAMPLE APPLICATION DATA:');
      console.log('===========================');
      const sampleApp = result.apps[0];
      console.log(JSON.stringify(sampleApp, null, 2));
    }
    
    // Show sample link data
    if (result.links.length > 0) {
      console.log('\n🔗 SAMPLE LINK DATA:');
      console.log('===================');
      const sampleLink = result.links[0];
      console.log(JSON.stringify(sampleLink, null, 2));
    }
    
    console.log('\n✅ Test completed successfully!');
    return result;
    
  } catch (error) {
    console.error('❌ Test failed:', error);
    return null;
  }
};

// Make it available for testing in browser console
window.testXmlConversionBrowser = testXmlConversionBrowser;