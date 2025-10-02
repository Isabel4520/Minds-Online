<?php
// Rename this file to config.php and set your database credentials
return [
  'db' => [
    'host' => '127.0.0.1',
    'port' => '3306',
    'name' => 'parqueadero',
    'user' => 'root',
    'pass' => '',
    'charset' => 'utf8mb4',
    'collation' => 'utf8mb4_general_ci',
  ],
  'app' => [
    'rate_per_hour' => 3000,
  ],
];
