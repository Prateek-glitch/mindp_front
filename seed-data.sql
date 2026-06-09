-- Seed data for employees table
-- Run this in your Supabase SQL Editor

INSERT INTO public.employees (
  "EmployeeNumber", "JobRole", "Department", "PerformanceRating", "YearsAtCompany",
  "JobInvolvement", "Age", "Gender", "MaritalStatus", "Education", "EducationField",
  "MonthlyIncome", "Attrition"
) VALUES
  (1, 'Senior Engineer', 'Engineering', 5, 5, 4, 35, 'Male', 'Married', 4, 'Technical', 8000, 'No'),
  (2, 'Senior Engineer', 'Engineering', 4, 4, 4, 32, 'Female', 'Single', 3, 'Technical', 7500, 'No'),
  (3, 'Product Manager', 'Product', 5, 6, 5, 38, 'Male', 'Married', 4, 'Business', 9000, 'No'),
  (4, 'Junior Engineer', 'Engineering', 3, 2, 3, 26, 'Female', 'Single', 3, 'Technical', 5000, 'No'),
  (5, 'Engineering Manager', 'Engineering', 4, 7, 5, 40, 'Male', 'Married', 4, 'Technical', 12000, 'No'),
  (6, 'Product Director', 'Product', 5, 8, 5, 42, 'Female', 'Married', 4, 'Business', 15000, 'No'),
  (7, 'Mid-Level Engineer', 'Engineering', 3, 3, 3, 28, 'Male', 'Single', 3, 'Technical', 6000, 'No'),
  (8, 'Junior PM', 'Product', 3, 2, 3, 27, 'Female', 'Single', 3, 'Business', 5500, 'No'),
  (9, 'Senior Designer', 'Design', 4, 5, 4, 34, 'Male', 'Married', 3, 'Design', 7000, 'No'),
  (10, 'Senior Engineer', 'Engineering', 4, 4, 4, 31, 'Female', 'Single', 4, 'Technical', 7800, 'No'),
  (11, 'Junior Engineer', 'Engineering', 2, 1, 2, 24, 'Male', 'Single', 3, 'Technical', 4500, 'No'),
  (12, 'Mid-Level Engineer', 'Engineering', 3, 3, 3, 29, 'Female', 'Single', 3, 'Technical', 6200, 'No'),
  (13, 'Senior PM', 'Product', 4, 5, 4, 36, 'Male', 'Married', 4, 'Business', 10000, 'No'),
  (14, 'Junior Engineer', 'Engineering', 2, 1, 2, 25, 'Female', 'Single', 3, 'Technical', 4800, 'No'),
  (15, 'Mid-Level Engineer', 'Engineering', 3, 3, 3, 30, 'Male', 'Single', 3, 'Technical', 6500, 'No'),
  (16, 'Senior Engineer', 'Engineering', 5, 6, 5, 37, 'Female', 'Married', 4, 'Technical', 8500, 'No'),
  (17, 'Product Manager', 'Product', 4, 4, 4, 33, 'Male', 'Married', 3, 'Business', 8200, 'No'),
  (18, 'UX Designer', 'Design', 3, 2, 3, 29, 'Female', 'Single', 3, 'Design', 6800, 'No'),
  (19, 'Data Analyst', 'Analytics', 4, 3, 4, 31, 'Male', 'Married', 3, 'Technical', 6500, 'No'),
  (20, 'QA Engineer', 'Engineering', 3, 2, 3, 27, 'Female', 'Single', 3, 'Technical', 5700, 'No'),
  (21, 'DevOps Engineer', 'Engineering', 4, 4, 4, 34, 'Male', 'Married', 3, 'Technical', 7200, 'No'),
  (22, 'Business Analyst', 'Product', 3, 2, 3, 28, 'Female', 'Single', 3, 'Business', 6000, 'No'),
  (23, 'Senior Analyst', 'Analytics', 5, 6, 5, 39, 'Male', 'Married', 4, 'Technical', 9500, 'No'),
  (24, 'Junior Designer', 'Design', 2, 1, 2, 24, 'Female', 'Single', 3, 'Design', 4900, 'No'),
  (25, 'Solutions Architect', 'Engineering', 5, 7, 5, 41, 'Male', 'Married', 4, 'Technical', 11500, 'No'),
  (26, 'Marketing Manager', 'Marketing', 3, 2, 3, 30, 'Female', 'Married', 3, 'Business', 7000, 'No'),
  (27, 'Content Strategist', 'Marketing', 4, 3, 4, 32, 'Male', 'Single', 3, 'Business', 6300, 'No'),
  (28, 'Database Admin', 'Engineering', 4, 5, 4, 36, 'Male', 'Married', 3, 'Technical', 7600, 'No'),
  (29, 'Product Operations', 'Product', 3, 2, 3, 26, 'Female', 'Single', 3, 'Business', 5800, 'No'),
  (30, 'Senior Developer', 'Engineering', 4, 5, 4, 36, 'Male', 'Married', 4, 'Technical', 8300, 'No'),
  (31, 'Systems Administrator', 'IT', 3, 3, 3, 35, 'Male', 'Married', 3, 'Technical', 6900, 'No'),
  (32, 'User Research Manager', 'Product', 4, 4, 4, 33, 'Female', 'Married', 3, 'Business', 7200, 'No'),
  (33, 'Release Manager', 'Engineering', 4, 3, 4, 38, 'Male', 'Married', 3, 'Technical', 7400, 'No'),
  (34, 'Security Engineer', 'Engineering', 5, 4, 5, 40, 'Male', 'Married', 4, 'Technical', 9200, 'No'),
  (35, 'Compliance Officer', 'Operations', 4, 3, 4, 37, 'Female', 'Single', 3, 'Business', 7100, 'No'),
  (36, 'Backend Engineer', 'Engineering', 4, 2, 4, 28, 'Male', 'Single', 3, 'Technical', 6800, 'No'),
  (37, 'Product Coordinator', 'Product', 3, 1, 3, 24, 'Female', 'Single', 3, 'Business', 5400, 'No')
ON CONFLICT ("EmployeeNumber") DO NOTHING;

-- Calculate competency gaps for all employees
DO $$
DECLARE
    emp_record RECORD;
BEGIN
    FOR emp_record IN SELECT "EmployeeNumber" FROM employees LOOP
        PERFORM calculate_competency_gap(emp_record."EmployeeNumber");
        PERFORM check_promotion_readiness(emp_record."EmployeeNumber");
    END LOOP;
END $$;

-- Verify the data
SELECT COUNT(*) as total_employees FROM employees;
SELECT * FROM employees LIMIT 5;
