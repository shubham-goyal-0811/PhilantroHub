import mongoose,{Schema} from 'mongoose';
import jwt from 'jsonwebtoken'
import bcrypt from 'bcrypt';


const userSchema = new Schema(
    {
        username:{
            type : String,
            required : true,
            unique : true,
            lowercase : true,
            trim : true,
            index : true
        },
        email:{
            type:String,
            required : true,
            unique : true,
            lowercase : true,
            trim : true,
        },
        fullName:{
            type:String,
            required : true,
            trim : true,
            index : true
        },
        avatar:{
            type : String,
            required : false,
        },
        // Required for NGO accounts only; donors may skip it.
        idProof : {
            type : String,
            required : function () { return this.role === "NGO"; }
        },
        // NGO Darpan unique ID (NITI Aayog's registry), e.g. "DL/2017/0123456".
        darpanId : {
            type : String,
            uppercase : true,
            trim : true,
            unique : true,
            sparse : true,
        },
        // NGO registration certificate uploaded at signup.
        ngoDocument : {
            type : String,
        },
        // Admin review of an NGO account. Accounts created before this field
        // existed have no status and are treated as legacy (still listed).
        verification : {
            status : { type : String, enum : ["pending","verified","rejected"] },
            note : { type : String, trim : true },
            reviewedBy : { type : Schema.Types.ObjectId, ref : "User" },
            reviewedAt : { type : Date },
        },
        role : {
            type : String,
            enum : ['User','NGO','Admin'],
            required : true,
        },
        mobileNo : {
            type : String,
            required : true
        },
        donation:[
            {
            type : Schema.Types.ObjectId,
            ref : "Ticket"
            }
        ],
        password:{
            type:String,
            required : [true,"Password is required"],
        },
        refreshToken:{
            type:String
        }
    },
    {
        timestamps: true
    }

);

userSchema.pre("save",async function (next){
    if(!this.isModified("password"))    return next();
    this.password = await bcrypt.hash(this.password,10);
    next();
})


userSchema.methods.isPasswordCorrect = async function (password) {
    return await bcrypt.compare(password,this.password);//returns boolean
}

userSchema.methods.generateAccessToken = function () {
    return jwt.sign(
        {
        _id : this._id,
        email : this.email,
        username : this.username,
        fullName : this.fullName,
        role : this.role
        },
        process.env.ACCESS_TOKEN_SECRET,
        {
        expiresIn : process.env.ACCESS_TOKEN_EXPIRY
        }
    )
}

userSchema.methods.generateRefreshToken = function () {
    return jwt.sign(
        {
        _id : this._id,
        
        },
        process.env.REFRESH_TOKEN_SECRET,
        {
        expiresIn : process.env.REFRESH_TOKEN_EXPIRY
        }
    )
}


export const User = mongoose.model("User",userSchema);
