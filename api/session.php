<?php
require_once __DIR__ . '/../config/helpers.php';
json_response(['success' => true, 'user' => current_user()]);
