function testLabelUpdate() 
{
  const fileId =  "17guXw80UfYolxmBCSYPSgzAUEvycLBzQ-gYxmlTI0J0";
  const labelText = "S3 - Internal";
  const userEmail = "xebia.gadmin@dev.bitvavo.com";
  const requestor = "peter.roelant@dev.bitvavo.com";
  
  try
  {
    // step 1 : add admin to file to give sufficient rights 
    addEditorToFile(userEmail, fileId, requestor) 
    // step 2 : update the label
    updateDataLabel(fileId, labelText, userEmail);
    // step 3 : remove the admin as editor from the file 
    removeEditorFromFile(userEmail, fileId, requestor)
  } catch(e) {
    console.log (e.message)
  }  
}

function deptList()
{
  var dept = getDepartmentList();
  var debugu = true;
}

function testDepartmentFetch() {
  const list = getDepartmentList();
  console.log("Departments found:", list);
  
  const map = getDepartmentReviewerMap();
  console.log("Reviewer Map:", map);
}