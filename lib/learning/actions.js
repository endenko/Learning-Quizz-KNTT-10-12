'use strict';
const catalog = require('./catalog'), m = require('./materials'), practice = require('./practice');
const {getLessonPlan,saveLessonPlan}=require('./lesson-plan');
module.exports = {actions:{getLessons:catalog.getLessons,getLesson:catalog.getLesson,markLessonRead:catalog.markLessonRead,
  getLessonPlan,saveLessonPlan,listMaterials:m.listMaterials,materialSave:m.saveMaterial,materialDelete:m.deleteMaterial,...practice}};
