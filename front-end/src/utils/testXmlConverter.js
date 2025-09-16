/**
 * Test script for XML to DataFrames converter
 * Run this to test the conversion and see data completeness
 */

import { convertXMLToDataFrames, getSampleDataFrameStructure } from './xmlToDataframes.js';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

// Get current directory for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

/**
 * Test the XML conversion with the university system XML file
 */
const testXmlConversion = () => {
  try {
    console.log('🧪 Testing XML to DataFrames conversion...\n');
    
    // Read the XML file
    const xmlPath = join(__dirname, '../assets/Syst-me-d-Information-Universitaire---Campus-Num-rique-2025-09-10.xml');
    const xmlContent = readFileSync(xmlPath, 'utf-8');
    
    console.log('📄 Loaded XML file:', xmlPath.split('/').pop());
    
    // Convert XML to dataframes
    const result = convertXMLToDataFrames(xmlContent);
    
    console.log('\n📊 CONVERSION RESULTS:');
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
    
    // Show expected structure
    console.log('\n📋 EXPECTED STRUCTURE:');
    console.log('=====================');
    const expectedStructure = getSampleDataFrameStructure();
    console.log('Apps Required Columns:', expectedStructure.apps.required_columns.join(', '));
    console.log('Links Required Columns:', expectedStructure.links.required_columns.join(', '));
    
    return result;
    
  } catch (error) {
    console.error('❌ Test failed:', error);
    return null;
  }
};

// Run the test
testXmlConversion();