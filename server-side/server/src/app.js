import express from 'express'
import cors from 'cors'
import cookieparser from 'cookie-parser'

const app = express();
app.use(cors({
    origin : process.env.CORS_ORIGIN || 'http://localhost:5173' ,
    credentials : true
}))

app.use(express.json({limit : "16kb"}))//for data coming from express files
app.use(express.urlencoded({extended:true,limit:"16kb"}));//for data coming from Url
// public/temp holds uploads (including ID documents) in transit, so it is not served.
app.use(cookieparser());//used to access cookies of the browser

import userRouter from './routes/user.routes.js';
app.use("/api/v1/users",userRouter);

import ngoRouter from './routes/ngo.routes.js';
app.use("/api/v1/ngo",ngoRouter);

import ticketRouter from './routes/tickets.routes.js';
app.use("/api/v1/ticket",ticketRouter);

import adminRouter from './routes/admin.routes.js';
app.use("/api/v1/admin",adminRouter);

import { errorHandler, notFound } from "./middlewares/error.middleware.js";
app.use(notFound);
app.use(errorHandler);

export {app};