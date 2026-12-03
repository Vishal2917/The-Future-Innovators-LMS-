# The Future Innovators LMS

A lightweight student and fee management app for The Future Innovators. It runs as a self-contained browser app with no package installation or database setup.

## Start

Open `index.html` in a modern browser. Add students from the **Add student** button. The app saves records automatically in the current browser on this device.

## Included

- Create, view, update, and delete student records
- Track a fee cycle, due amount, payment made, remaining balance, and cleared or pending status
- Record a payment and generate its fee receipt
- Generate a current fee slip for any student and print it or save it as PDF
- Download all student and fee data as an `.xlsx` workbook that opens in Excel
- View classroom photos in an automatic, infinite left-to-right carousel on the login page; it advances every three seconds
- Search, filter, and sort student records

The initial list is empty. **Load sample records** adds clearly labeled example learners so you can explore the interface; delete those examples before entering real records.

## Data storage

This starter version stores records in browser local storage, so they remain on this device and in this browser. Use the Excel download as an offline backup. Records are not yet shared between devices or connected to a hosted MongoDB database.
