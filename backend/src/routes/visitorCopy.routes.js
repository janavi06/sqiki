import express from 'express';
import {rateLimit} from 'express-rate-limit';
import {accept} from '../services/visitorCopy.service.js';
const router=express.Router();
router.post('/visitor-copy',rateLimit({windowMs:60000,limit:60}),
  express.text({type:'application/json',limit:'5mb',inflate:false}),async(req,res)=>{
    const id=await accept(req.get('x-copy-time'),req.get('x-copy-signature'),req.body);
    res.json({id});
  });
export default router;
