/**
 * 00. Parameters & Menu
 * Defines global constants, configuration, and menu items.
 */

// --- CONFIGURATION ---
const MASTER_SHEET_ID = '1kZWgfU_c2GzgHkCs-r3w_IzN9Cfr5OmRITCkxQwbtiE'; 
const LOG_SHEET_NAME = 'System_Logs';
const REQUEST_SHEET_NAME = 'Requests';
const DATA_SHEET_NAME = 'Data'; 
const PARAMETER_SHEET_NAME = 'Parameters'; 

const REVIEWER_EMAIL = 'p.roelant@laurens.nl'; // Default fallback
const ERROR_EMAIL = 'p.roelant@laurens.nl';
const SCRIPT_USER = 'p.roelant@laurens.nl';
const MAX_EXECUTION_TIME = 1000 * 60 * 25; // 25 mins

// --- COLUMN INDICES (Requests Sheet) ---
const COL_REQUEST_ID = 0; 
const COL_TIMESTAMP = 1;
const COL_OLD_LABEL = 2;
const COL_NEW_LABEL = 3;
const COL_USER = 4;
const COL_FILE_ID = 5; 
const COL_FLOW = 6;
const COL_STATUS = 7;
const COL_REASON = 8;
const COL_REV_REASON = 9;
const COL_DEPARTMENT = 10;      // Column K
const COL_REVIEWER_EMAIL = 11;  // Column L
const COL_DOC_NAME = 12;        // Column M (New)

// --- COLUMN INDICES (Parameters Sheet) ---
const COL_PARAM_DEPT = 4; // Column E (0-based index 4)
const COL_PARAM_REVIEWER = 5; // Column F (0-based index 5)

// Flow Statuses
const STATUS = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',       
  DENIED: 'DENIED',           
  REVERTED: 'REVERTED',
  AUTO_APPLIED: 'AUTO_APPLIED',
  ERROR: 'ERROR',
  QUEUED: 'QUEUED',
  SUCCESS: 'SUCCESS',         
  REJECTED_SENT: 'REJECTED_SENT' 
};

// --- DRIVE LABELS CONFIGURATION ---
const DATA_CLASSIFICATION_LABEL_ID = 'CPqLAe7JpRdLlfbE4DDXwdt3l6aDWHTx9ZjSNNEbbFcb'; 
const CLASSIFICATION_FIELD_ID = '232D1CEA70';       

// Map readable names to specific Drive Label "Choice" or "Option" IDs
const LABEL_VALUE_MAP = {
'S1 - Zeer Vertrouwelijk':'016EBC4FF7',
'S2 - Vertrouwelijk':'EB46C4587B',
'S3 - Intern':'264F0353B4',
'S4 - Publiek':'877F8C05F0'
};

// --- CONSTANTS ---
const SENSITIVITY_LEVELS = [
  'S1 - Zeer Vertrouwelijk', 
  'S2 - Vertrouwelijk', 
  'S3 - Intern', 
  'S4 - Publiek'
];

// --- MENU ---
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('DCL')
    .addItem('Setup Sheets', 'setupSheetStructure')
    .addSeparator()
    .addItem('Process Batch Queue', 'processBatchQueue')
    .addItem('Reset Batch Pointer', 'resetBatchPointer') 
    .addSeparator()
    .addItem('oauth Service', 'showSidebar') 
    .addToUi();
}