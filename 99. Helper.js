function listDetailedDriveLabels() {
  try {
    // 1. Request the FULL view to ensure Fields and Choices are returned
    const response = DriveLabels.Labels.list({
      useAdminAccess: true,
      view: 'LABEL_VIEW_FULL' 
    });
    
    const labels = response.labels || [];

    if (labels.length === 0) {
      console.log("No labels found.");
      return;
    }

    console.log("--- START OF DRIVE LABELS LIST ---");

    // 2. Iterate through each Label
    const detailedData = labels.map(label => {
      const labelTitle = label.properties?.title || label.name;
      console.log(`\nLABEL: ${labelTitle}`);
      console.log(`Label ID: ${label.id}`);

      // Map fields for this label
      const fields = label.fields || [];
      const fieldData = fields.map(field => {
        const fieldTitle = field.properties?.displayName || field.id;
        console.log(`  └─ FIELD: ${fieldTitle}`);
        console.log(`     Field ID: ${field.id}`);

        // 3. Check for Choices (only exists on Selection/User/Metadata fields)
        let choicesData = [];
        const selectionOptions = field.selectionOptions; // Access selection options
        
        if (selectionOptions && selectionOptions.choices) {
           choicesData = selectionOptions.choices.map(choice => {
             const choiceTitle = choice.properties?.displayName || choice.id;
             console.log(`       └─ CHOICE: ${choiceTitle}`);
             console.log(`          Choice ID: ${choice.id}`);
             
             return {
               id: choice.id,
               displayName: choiceTitle
             };
           });
        }

        return {
          id: field.id,
          displayName: fieldTitle,
          choices: choicesData
        };
      });

      // Return structured object for this label
      return {
        id: label.id,
        name: label.name,
        displayName: labelTitle,
        fields: fieldData
      };
    });

    console.log("\n--- END OF LIST ---");
    
    // Return the full nested structure for use in other functions
    return detailedData;

  } catch (error) {
    console.error("Error fetching labels:", error.toString());
    if (error.details) {
      console.error("Details:", JSON.stringify(error.details, null, 2));
    }
  }
}



function listAllDriveLabelsSimple() {
  try {
    // List all labels using the Drive Labels API
    const response = DriveLabels.Labels.list({useAdminAccess :true });
    DriveLabels.Labels.list()
    const labels = response.labels || [];

    if (labels.length === 0) {
      console.log("No labels found.");
      return;
    }

    // Log header
    console.log("Label Name".padEnd(40) + "Label ID");
    console.log("-".repeat(60));

    // Iterate and log each label
    labels.forEach(label => {
      const name = label.name || "(no name)";
      const id = label.id || "(no id)";
      console.log(name.padEnd(40) + id);
    });

    // Optional: Return as array of objects
    return labels.map(label => ({
      id: label.id,
      name: label.name,
      displayName: label.properties?.title || label.name
    }));

  } catch (error) {
    console.error("Error fetching labels:", error.toString());
    if (error.details) {
      console.error("Details:", JSON.stringify(error.details, null, 2));
    }
  }
}

