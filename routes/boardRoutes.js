// express module 불러오기
const express = require("express");
// 라우터 생성
const router = express.Router();

// 로그인 여부 확인
router.use((req,res,next)=>{
    if(!req.session.userid) {
        return res.redirect('/users/login');
    }
    res.locals.userid = req.session.userid;
    res.locals.name = req.session.name;
    next();
});

// 라우팅 설정
router.route('/write')
.get((req,res)=>{
    res.render('write');
})
.post(async(req,res)=>{
    // post data 얻기
    const { title, content } = req.body;
    const userid = req.session.userid;
    if(!userid || !title || !content) {
        return res.status(400).send('필수값이 입력되지 않았습니다.');
    }
    // mysql 모듈 불러오기
    const dbConn = require('../db/dbConnect');
    // 글 등록
    try{
        let sql = `insert into board values(NULL,?,?,?,0,now(),'')`;
        let [results] = await dbConn.query(sql, [userid, title, content]);
        console.log('글 등록 성공:', results);
        return res.redirect('/board/list');
    } catch(err) {
        console.error('쿼리 실행 오류:', err);
        return res.status(400).send('쿼리 실행 오류');
    }
});


// 글 목록
router.route('/list{/*page}') // 선택적 파라메터로 page 받기
.get(async(req,res)=>{
    let page = Number(req.params.page || 0); // 페이지 받기
    let keyword = req.query.keyword || ''; // 검색어 받기
    // 변수 설정
    let totalCount = 0; // 총 글 수
    let pageCount = 5; // 한 페이지에 보여줄 글 수
    let totalPage = 0; // 총 페이지 수
    let offset = 0; // 페이지의 시작 글 위치
    // db 연결
    let dbConn = require('../db/dbConnect');
    try{
        // 전체 글의 수 조회
        let sql = `select count(*) as cnt from board where title like ?`;
        let [results] = await dbConn.query(sql, [`%${keyword}%`]);
        totalCount = results[0].cnt;
        totalPage = Math.ceil(totalCount / pageCount);
        if(!Number.isInteger(page) || page < 0) page = 0;
        if(page >= totalPage) page = Math.max(0, totalPage - 1);
        offset = page * pageCount;
    } catch(err) {
        console.error('전체 글수 조회 오류:', err);
        return res.status(400).send('전체 글수 조회 오류');
    }
    // 페이지 글 목록 조회
    try{
        let sql = `select idx,userid, title, reg_date, hit from board where title like ? order by idx desc limit ${offset}, ${pageCount}`;
        let [rows] = await dbConn.query(sql, [`%${keyword}%`]);
        return res.render('list', {rows: rows, page: page, totalPage: totalPage, totalCount: totalCount, keyword: keyword});
    }
    catch(err) {
        console.error('페이지 글 목록 조회 오류:', err);
        return res.status(400).send('게시판 목록 조회 오류');
    }
});
// 글 보기
router.route('/view/:idx')
.get(async (req, res)=>{
    let idx = req.params.idx;
    let page = Number(req.query.page) || 0;
    // db 연결
    let dbConn = require('../db/dbConnect');
    
    function n12br(str){
        if( typeof str !== 'string') return str;
        return str.replace(/&/g, '&amp;')
                  .replace(/</g, '&lt;')
                  .replace(/>/g, '&gt;')
                  .replace(/\n/g, '<br>');
    }
    try{
        let sql = `select * from board where idx = ?`;
        let [rows] = await dbConn.query(sql, [idx]);
        if ( rows.length == 0 ) return res.status(400).send('글이 존재하지 않습니다.');

        // 작성자가 아닐 경우 조회수 증가
        if(rows[0].userid != req.session.userid) {
            let sql = `update board set hit=hit+1 where idx=?`;
            await dbConn.query(sql, [idx]);
            rows[0].hit++;
        }

        // 줄바꿈 처리
        rows[0].content = n12br(rows[0].content);
        return res.render('view', { row: rows[0], page: page, keyword: req.query.keyword || '' });
    } catch(err) {
        console.error(`${idx} 글번호 조회 오류:`, err);
        return res.status(400).send('글 조회 오류');
    }
});
// 글 수정
router.route('/edit/:idx')
.get(async (req, res)=>{
    let idx = req.params.idx;
    // db 연결
    let dbConn = require('../db/dbConnect');
    
    try{
        let sql = `select * from board where idx = ?`;
        let [rows] = await dbConn.query(sql, [idx]);
        if ( rows.length == 0 ) return res.status(400).send('글이 존재하지 않습니다.');

        // 글 작성자 확인
        if(rows[0].userid != req.session.userid) {
            return res.status(403).send('수정 권한이 없습니다.');
        }

        return res.render('edit', {row: rows[0]});
    } catch(err) {
        console.error(`${idx} 글번호 조회 오류:`, err);
        return res.status(400).send('글 조회 오류');
    }
})
.post(async (req,res)=>{
    // 글 번호 파라메터
    let idx = req.params.idx;
    // post data 얻기
    const { title, content } = req.body;
    const userid = req.session.userid;
    if(!userid || !title || !content) {
        return res.status(400).send('필수값이 입력되지 않았습니다.');
    }
    // mysql 모듈 불러오기
    const dbConn = require('../db/dbConnect');
    // 글 수정
    try{
        let sql = `update board set title=?, content=? where idx=? and userid=?`;
        let [results] = await dbConn.query(sql, [title, content, idx, userid]);

        if(results.affectedRows == 0) {
            return res.status(403).send('수정 권한이 없거나 글이 존재하지 않습니다.');
        }

        return res.redirect('/board/list');
    } catch(err) {
        console.error('업데이트 쿼리 실행 오류:', err);
        return res.render('edit_res', {error:true});
    }
});
// 글 삭제
router.route('/del/:idx')
.get(async (req, res)=>{
    let idx = req.params.idx;
    // mysql 모듈 불러오기
    const dbConn = require('../db/dbConnect');

    try{
        let sql = `select * from board where idx=?`;
        let [rows] = await dbConn.query(sql, [idx]);
        if(rows.length == 0) {
            return res.status(400).send('글이 존재하지 않습니다.');
        }

        // 글 작성자 확인
        if(rows[0].userid != req.session.userid) {
            return res.status(403).send('삭제 권한이 없습니다.');
        }

        return res.render('del');
    } catch(err) {
        console.error('쿼리 실행 오류:', err);
        return res.status(400).send('글 조회 오류');
    }
})
.post(async (req, res)=>{
    let idx = req.params.idx;

    // mysql 모듈 불러오기
    const dbConn = require('../db/dbConnect');
    // 글 삭제
    try{
        let sql = `delete from board where idx=? and userid=?`;
        let [results] = await dbConn.query(sql, [idx, req.session.userid]);

        if(results.affectedRows == 0) {
            return res.status(403).send('삭제 권한이 없거나 글이 존재하지 않습니다.');
        }

        return res.redirect('/board/list');
    } catch(err) {
        console.error('삭제 쿼리 실행 오류:', err);
        return res.render('del_res', {error:true});
    }

});
module.exports = router;
