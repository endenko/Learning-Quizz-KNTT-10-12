'use strict';
const {importExamWord,listExams,getExam,exportExamWord,saveExam,publishExam,shareExam,archiveExam}=require('./exams');
const {createExamRoom,listExamRooms,updateExamRoom,openWaiting,startRoom,joinExamRoom,approveStudent,finishRoom,cancelRoom}=require('./rooms');
const {startExam,resumeExam,saveAnswer,submitExam,reportViolation,transferSession,extendAttempt,getRoomMonitor,reconcileRoom}=require('./attempts');
const reports=require('./reports');
const {listTermTemplates,getTermTemplate}=require('./term-templates');
module.exports={actions:{importExamWord,listExams,getExam,exportExamWord,saveExam,publishExam,shareExam,archiveExam,listTermTemplates,getTermTemplate,
  createExamRoom,listExamRooms,updateExamRoom,openWaiting,startRoom,joinExamRoom,approveStudent,finishRoom,cancelRoom,
  startExam,resumeExam,saveAnswer,submitExam,reportViolation,transferSession,extendAttempt,getRoomMonitor,reconcileRoom,...reports}};
