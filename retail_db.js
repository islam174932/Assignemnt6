const mysql = require('./node_modules/mysql2/promise');

async function getConnection() {
  return mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'your_password',
    database: 'retail_store',
  });
}

async function task1_createTables(db) {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS Suppliers (
      SupplierID INT PRIMARY KEY AUTO_INCREMENT,
      SupplierName TEXT NOT NULL,
      ContactNumber TEXT
    )
  `);
  await db.execute(`
    CREATE TABLE IF NOT EXISTS Products (
      ProductID INT PRIMARY KEY AUTO_INCREMENT,
      ProductName TEXT NOT NULL,
      Price DECIMAL(10,2),
      StockQuantity INT,
      SupplierID INT,
      FOREIGN KEY (SupplierID) REFERENCES Suppliers(SupplierID)
    )
  `);
  await db.execute(`
    CREATE TABLE IF NOT EXISTS Sales (
      SaleID INT PRIMARY KEY AUTO_INCREMENT,
      ProductID INT,
      QuantitySold INT,
      SaleDate DATE,
      FOREIGN KEY (ProductID) REFERENCES Products(ProductID)
    )
  `);
}

async function task2_addCategoryColumn(db) {
  await db.execute(`ALTER TABLE Products ADD COLUMN Category TEXT`);
}

async function task3_removeCategoryColumn(db) {
  await db.execute(`ALTER TABLE Products DROP COLUMN Category`);
}

async function task4_changeContactNumberType(db) {
  await db.execute(`ALTER TABLE Suppliers MODIFY COLUMN ContactNumber VARCHAR(15)`);
}

async function task5_addNotNullToProductName(db) {
  await db.execute(`ALTER TABLE Products MODIFY COLUMN ProductName TEXT NOT NULL`);
}

async function task6_basicInserts(db) {
  await db.execute(`
    INSERT INTO Suppliers (SupplierName, ContactNumber)
    VALUES ('FreshFoods', '01001234567')
  `);

  const [[supplier]] = await db.execute(
    `SELECT SupplierID FROM Suppliers WHERE SupplierName = 'FreshFoods'`
  );
  const sid = supplier.SupplierID;

  await db.execute(`
    INSERT INTO Products (ProductName, Price, StockQuantity, SupplierID) VALUES
    ('Milk',  15.00, 50, ?),
    ('Bread', 10.00, 30, ?),
    ('Eggs',  20.00, 40, ?)
  `, [sid, sid, sid]);

  const [[milk]] = await db.execute(
    `SELECT ProductID FROM Products WHERE ProductName = 'Milk'`
  );
  await db.execute(`
    INSERT INTO Sales (ProductID, QuantitySold, SaleDate)
    VALUES (?, 2, '2025-05-20')
  `, [milk.ProductID]);
}

async function task7_updateBreadPrice(db) {
  await db.execute(`UPDATE Products SET Price = 25.00 WHERE ProductName = 'Bread'`);
}

async function task8_deleteEggs(db) {
  await db.execute(`DELETE FROM Products WHERE ProductName = 'Eggs'`);
}

async function task9_totalQuantitySoldPerProduct(db) {
  const [rows] = await db.execute(`
    SELECT p.ProductName, SUM(s.QuantitySold) AS TotalSold
    FROM Products p
    JOIN Sales s ON p.ProductID = s.ProductID
    GROUP BY p.ProductID, p.ProductName
  `);
  return rows;
}

async function task10_highestStockProduct(db) {
  const [rows] = await db.execute(`
    SELECT ProductName, StockQuantity
    FROM Products
    ORDER BY StockQuantity DESC
    LIMIT 1
  `);
  return rows[0];
}

async function task11_suppliersStartingWithF(db) {
  const [rows] = await db.execute(`
    SELECT * FROM Suppliers WHERE SupplierName LIKE 'F%'
  `);
  return rows;
}

async function task12_productsNeverSold(db) {
  const [rows] = await db.execute(`
    SELECT p.* FROM Products p
    LEFT JOIN Sales s ON p.ProductID = s.ProductID
    WHERE s.SaleID IS NULL
  `);
  return rows;
}

async function task13_salesWithProductDetails(db) {
  const [rows] = await db.execute(`
    SELECT s.SaleID, p.ProductName, s.QuantitySold, s.SaleDate
    FROM Sales s
    JOIN Products p ON s.ProductID = p.ProductID
  `);
  return rows;
}

async function task14_createUserAndGrantPermissions(db) {
  await db.execute(`CREATE USER IF NOT EXISTS 'store_manager'@'localhost' IDENTIFIED BY 'manager_pass'`);
  await db.execute(`GRANT SELECT, INSERT, UPDATE ON retail_store.* TO 'store_manager'@'localhost'`);
  await db.execute(`FLUSH PRIVILEGES`);
}

async function task15_revokeUpdatePermission(db) {
  await db.execute(`REVOKE UPDATE ON retail_store.* FROM 'store_manager'@'localhost'`);
  await db.execute(`FLUSH PRIVILEGES`);
}

async function task16_grantDeleteOnSales(db) {
  await db.execute(`GRANT DELETE ON retail_store.Sales TO 'store_manager'@'localhost'`);
  await db.execute(`FLUSH PRIVILEGES`);
}

module.exports = {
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
};
