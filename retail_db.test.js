const {
  getConnection,
  task1_createTables,
  task2_addCategoryColumn,
  task3_removeCategoryColumn,
  task4_changeContactNumberType,
  task5_addNotNullToProductName,
  task6_basicInserts,
  task7_updateBreadPrice,
  task8_deleteEggs,
  task9_totalQuantitySoldPerProduct,
  task10_highestStockProduct,
  task11_suppliersStartingWithF,
  task12_productsNeverSold,
  task13_salesWithProductDetails,
  task14_createUserAndGrantPermissions,
  task15_revokeUpdatePermission,
  task16_grantDeleteOnSales,
} = require('./retail_db');

let db;
let passed = 0;
let failed = 0;

function assert(condition, testName) {
  if (condition) {
    console.log(`  PASS  ${testName}`);
    passed++;
  } else {
    console.error(`  FAIL  ${testName}`);
    failed++;
  }
}

async function getColumns(table) {
  const [rows] = await db.execute(`SHOW COLUMNS FROM ${table}`);
  return rows.map(r => r.Field);
}

async function getColumnType(table, column) {
  const [rows] = await db.execute(`SHOW COLUMNS FROM ${table} LIKE '${column}'`);
  return rows[0] ? rows[0].Type : null;
}

async function tableExists(table) {
  const [rows] = await db.execute(
    `SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA='retail_store' AND TABLE_NAME=?`,
    [table]
  );
  return rows.length > 0;
}

async function cleanDatabase() {
  await db.execute(`SET FOREIGN_KEY_CHECKS = 0`);
  await db.execute(`DROP TABLE IF EXISTS Sales`);
  await db.execute(`DROP TABLE IF EXISTS Products`);
  await db.execute(`DROP TABLE IF EXISTS Suppliers`);
  await db.execute(`SET FOREIGN_KEY_CHECKS = 1`);
  await db.execute(`DROP USER IF EXISTS 'store_manager'@'localhost'`);
}

async function runTests() {
  db = await getConnection();
  await cleanDatabase();

  console.log('\nTask 1 - Create tables');
  await task1_createTables(db);
  assert(await tableExists('Suppliers'), 'Suppliers table created');
  assert(await tableExists('Products'), 'Products table created');
  assert(await tableExists('Sales'), 'Sales table created');

  const supplierCols = await getColumns('Suppliers');
  assert(supplierCols.includes('SupplierID'), 'Suppliers has SupplierID');
  assert(supplierCols.includes('SupplierName'), 'Suppliers has SupplierName');
  assert(supplierCols.includes('ContactNumber'), 'Suppliers has ContactNumber');

  const productCols = await getColumns('Products');
  assert(productCols.includes('ProductID'), 'Products has ProductID');
  assert(productCols.includes('SupplierID'), 'Products has SupplierID FK');

  const salesCols = await getColumns('Sales');
  assert(salesCols.includes('SaleDate'), 'Sales has SaleDate');

  console.log('\nTask 2 - Add Category column');
  await task2_addCategoryColumn(db);
  const afterAdd = await getColumns('Products');
  assert(afterAdd.includes('Category'), 'Category column added');

  console.log('\nTask 3 - Remove Category column');
  await task3_removeCategoryColumn(db);
  const afterDrop = await getColumns('Products');
  assert(!afterDrop.includes('Category'), 'Category column removed');

  console.log('\nTask 4 - Change ContactNumber to VARCHAR(15)');
  await task4_changeContactNumberType(db);
  const contactType = await getColumnType('Suppliers', 'ContactNumber');
  assert(contactType === 'varchar(15)', `ContactNumber is varchar(15), got: ${contactType}`);

  console.log('\nTask 5 - NOT NULL on ProductName');
  await task5_addNotNullToProductName(db);
  const [nameCol] = await db.execute(`SHOW COLUMNS FROM Products LIKE 'ProductName'`);
  assert(nameCol[0].Null === 'NO', 'ProductName has NOT NULL constraint');

  console.log('\nTask 6 - Basic inserts');
  await task6_basicInserts(db);

  const [suppliers] = await db.execute(`SELECT * FROM Suppliers WHERE SupplierName='FreshFoods'`);
  assert(suppliers.length === 1, 'FreshFoods supplier inserted');
  assert(suppliers[0].ContactNumber === '01001234567', 'FreshFoods contact number correct');

  const [products] = await db.execute(`SELECT * FROM Products ORDER BY ProductName`);
  assert(products.length === 3, '3 products inserted');
  const bread = products.find(p => p.ProductName === 'Bread');
  const milk  = products.find(p => p.ProductName === 'Milk');
  const eggs  = products.find(p => p.ProductName === 'Eggs');
  assert(milk  && parseFloat(milk.Price)  === 15.00, 'Milk price is 15.00');
  assert(bread && parseFloat(bread.Price) === 10.00, 'Bread price is 10.00');
  assert(eggs  && parseFloat(eggs.Price)  === 20.00, 'Eggs price is 20.00');
  assert(milk  && milk.StockQuantity  === 50, 'Milk stock is 50');
  assert(bread && bread.StockQuantity === 30, 'Bread stock is 30');
  assert(eggs  && eggs.StockQuantity  === 40, 'Eggs stock is 40');

  const [sales] = await db.execute(`SELECT * FROM Sales`);
  assert(sales.length === 1, 'One sale inserted');
  assert(sales[0].QuantitySold === 2, 'Milk sale quantity is 2');
  const saleDate = new Date(sales[0].SaleDate).toISOString().slice(0, 10);
  assert(saleDate === '2025-05-20', 'Sale date is 2025-05-20');

  console.log('\nTask 7 - Update Bread price');
  await task7_updateBreadPrice(db);
  const [[updatedBread]] = await db.execute(`SELECT Price FROM Products WHERE ProductName='Bread'`);
  assert(parseFloat(updatedBread.Price) === 25.00, 'Bread price updated to 25.00');

  console.log('\nTask 8 - Delete Eggs');
  await task8_deleteEggs(db);
  const [[eggsCheck]] = await db.execute(`SELECT COUNT(*) AS cnt FROM Products WHERE ProductName='Eggs'`);
  assert(eggsCheck.cnt === 0, 'Eggs deleted');
  const [[remainingCount]] = await db.execute(`SELECT COUNT(*) AS cnt FROM Products`);
  assert(remainingCount.cnt === 2, '2 products remain after deleting Eggs');

  console.log('\nTask 9 - Total quantity sold per product');
  const totalSold = await task9_totalQuantitySoldPerProduct(db);
  assert(totalSold.length === 1, 'One product has sales');
  assert(totalSold[0].ProductName === 'Milk', 'Sold product is Milk');
  assert(parseInt(totalSold[0].TotalSold) === 2, 'Total sold for Milk is 2');

  console.log('\nTask 10 - Product with highest stock');
  const top = await task10_highestStockProduct(db);
  assert(top.ProductName === 'Milk', 'Highest stock product is Milk (50)');
  assert(top.StockQuantity === 50, 'Highest stock quantity is 50');

  console.log('\nTask 11 - Suppliers starting with F');
  const fSuppliers = await task11_suppliersStartingWithF(db);
  assert(fSuppliers.length === 1, 'One supplier starts with F');
  assert(fSuppliers[0].SupplierName === 'FreshFoods', 'Supplier is FreshFoods');

  console.log('\nTask 12 - Products never sold');
  const neverSold = await task12_productsNeverSold(db);
  assert(neverSold.length === 1, 'One product never sold');
  assert(neverSold[0].ProductName === 'Bread', 'Never-sold product is Bread');

  console.log('\nTask 13 - Sales with product details');
  const salesDetails = await task13_salesWithProductDetails(db);
  assert(salesDetails.length === 1, 'One sale record returned');
  assert(salesDetails[0].ProductName === 'Milk', 'Sale is for Milk');
  assert(salesDetails[0].QuantitySold === 2, 'Quantity sold is 2');

  console.log('\nTask 14 - Create store_manager and grant SELECT, INSERT, UPDATE');
  await task14_createUserAndGrantPermissions(db);
  const [grants] = await db.execute(`SHOW GRANTS FOR 'store_manager'@'localhost'`);
  const grantsStr = grants.map(g => Object.values(g)[0]).join(' ');
  assert(grantsStr.includes('SELECT') || grantsStr.includes('ALL'), 'store_manager has SELECT');
  assert(grantsStr.includes('INSERT') || grantsStr.includes('ALL'), 'store_manager has INSERT');
  assert(grantsStr.includes('UPDATE') || grantsStr.includes('ALL'), 'store_manager has UPDATE');

  console.log('\nTask 15 - Revoke UPDATE from store_manager');
  await task15_revokeUpdatePermission(db);
  const [grantsAfterRevoke] = await db.execute(`SHOW GRANTS FOR 'store_manager'@'localhost'`);
  const revokedStr = grantsAfterRevoke.map(g => Object.values(g)[0]).join('\n');
  const hasGlobalUpdate = revokedStr.split('\n').some(line =>
    line.includes('retail_store') && line.includes('UPDATE') && line.includes('*.*') === false
      ? false
      : line.includes('*.`*`') && line.includes('UPDATE')
  );
  assert(!revokedStr.match(/GRANT.*UPDATE.*ON `retail_store`\.\*/), 'UPDATE revoked on retail_store.*');

  console.log('\nTask 16 - Grant DELETE on Sales only');
  await task16_grantDeleteOnSales(db);
  const [grantsAfterDelete] = await db.execute(`SHOW GRANTS FOR 'store_manager'@'localhost'`);
  const deleteGrantStr = grantsAfterDelete.map(g => Object.values(g)[0]).join('\n');
  assert(deleteGrantStr.includes('DELETE') && deleteGrantStr.includes('Sales'), 'DELETE granted on Sales table');

  await db.end();

  console.log(`\n${'─'.repeat(40)}`);
  console.log(`Results: ${passed} passed, ${failed} failed out of ${passed + failed} tests`);
  if (failed === 0) {
    console.log('All tests passed!');
  } else {
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Test runner error:', err.message);
  process.exit(1);
});
