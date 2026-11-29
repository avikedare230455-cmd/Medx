const mongoose = require("mongoose");
const bcrypt = require("bcrypt");

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, "Name is required"],
        trim: true
    },
    mobile: {
        type: String,
        required: [true, "Mobile number is required"],
        unique: [true, "Mobile number must be unique"],
        trim: true
    },
    email: {
        type: String,
        unique: [true, "Email must be unique"],
        lowercase: true,
        trim: true,
        match: [/\S+@\S+\.\S+/, "Email is invalid"]
    },
    password: {
        type: String,
        required: [true, "Password is required"]
    },
    role: {
        type: String,
        enum: ["Admin", "Receptionist", "Patient"],
        required: [true, "Role is required"]
    },
    status: {
        type: String,
        required: [true, "Status is required"],
        enum: ["Active", "Inactive", "Blocked"],
        default: "Active"
    }
}, { timestamps: true });

userSchema.methods.comparePassword = async function (candidatePassword) {
    return bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.toJSON = function () {
    const obj = this.toObject({ virtuals: true });
    delete obj.password;
    return obj;
};

const doctorSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, "Name is required"],
        trim: true
    },
    mobile: {
        type: String,
        required: [true, "Mobile number is required"],
        unique: [true, "Mobile number must be unique"],
        trim: true
    },
    email: {    
        type: String,
        unique: [true, "Email must be unique"],
        lowercase: true,
        trim: true,
        match: [/\S+@\S+\.\S+/, "Email is invalid"]
    },
    sepecialization: {
        type: String,
        required: [true, "Specialization is required"],
        trim: true
    },
    timings: {
        type: String,
        required: [true, "Timings are required"],
        trim: true
    }
}, { timestamps: true });

doctorSchema.pre("validate", function (next) {
    if (this._specialization && !this.sepecialization) {
        this.sepecialization = this._specialization;
    }
    next();
});

doctorSchema.virtual("specialization")
    .get(function () {
        return this.sepecialization;
    })
    .set(function (val) {
        this._specialization = val;
        this.sepecialization = val;
    });

doctorSchema.set("toJSON", { virtuals: true });
doctorSchema.set("toObject", { virtuals: true });

const bookingSchema = new mongoose.Schema({
    patient: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: [true, "Patient is required"]
    },
    date: {
        type: Date,
        required: [true, "Date is required"]
    },
    time: {
        type: String,
        required: [true, "Time is required"],
        trim: true
    },
    doctor: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Doctor",
        required: [true, "Doctor is required"]
    },
    status: {
        type: String,
        required: [true, "Status is required"],
        enum: ["Pending", "Confirmed", "Cancelled", "Visited"],
        default: "Pending"
    }
}, { timestamps: true });

const visitSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, "Name is required"],
        trim: true
    },
    mobile: {
        type: String,
        required: [true, "Mobile number is required"],
        trim: true
    },
    date: {
        type: Date,
        required: [true, "Date is required"]
    },
    time: {
        type: String,
        required: [true, "Time is required"],
        trim: true
    },
    doctor: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Doctor",
        required: [true, "Doctor is required"]
    },
    booking: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Booking",
        required: [true, "Booking is required"]
    }
}, { timestamps: true });

const visitDiseaseSchema = new mongoose.Schema({
    visit: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Visit",
        required: [true, "Visit is required"]
    },
    disease: {
        type: String,
        required: [true, "Disease is required"],
        trim: true
    },
    prescription: {
        type: String,
        required: [true, "Prescription is required"],
        trim: true
    }
}, { timestamps: true });

const testSchema = new mongoose.Schema({
    visit: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Visit",
        required: [true, "Visit is required"]
    },
    visitDisease: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "VisitDisease",
        required: [true, "Visit Disease is required"]
    },
    testName: {
        type: String,
        required: [true, "Test Name is required"],
        trim: true
    },
    testDate: {
        type: Date,
        required: [true, "Test Date is required"]
    },  
    report: {
        type: String,
        required: [true, "Test Report is required"],
        trim: true
    }
}, { timestamps: true });

const User = mongoose.model("User", userSchema);
const Doctor = mongoose.model("Doctor", doctorSchema);
const Booking = mongoose.model("Booking", bookingSchema);
const Visit = mongoose.model("Visit", visitSchema);
const VisitDisease = mongoose.model("VisitDisease", visitDiseaseSchema);
const Test = mongoose.model("Test", testSchema);

module.exports = {
    User,
    Doctor,
    Booking,
    Visit,
    VisitDisease,
    Test
};
