// 환경변수 불러오기
require('dotenv').config();

// mysql 모듈 불러오기
const mysql = require('mysql2/promise');

// DB 연결 설정
const dbConfig = {
    host: process.env.DBHOST,
    user: process.env.DBUSER,
    password: process.env.DBPASSWD,
    database: process.env.DATABASE,
    connectionLimit: 5,
    dateStrings: true
};

// 비밀번호 설정 확인
if (!dbConfig.password) {
    throw new Error("DBPASSWD가 설정되지 않았습니다.");
}

// 데이터베이스 연결 풀 생성
const pool = mysql.createPool(dbConfig);

// 모듈 내보내기
module.exports = pool;