import mongoose from "mongoose";

const adminSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
      lowercase: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
  },
  {
    collection: "admins",
    timestamps: true,
    versionKey: false,
  }
);

const AdminDocument = mongoose.model("Admin", adminSchema);

const Admin = {
  async findByEmail(email) {
    return AdminDocument.findOne({ email: email.trim().toLowerCase() }).lean();
  },

  async create({ email, passwordHash }) {
    return AdminDocument.create({
      email: email.trim().toLowerCase(),
      passwordHash,
    });
  },

  async updatePasswordByEmail(email, passwordHash) {
    return AdminDocument.findOneAndUpdate(
      { email: email.trim().toLowerCase() },
      { passwordHash },
      { new: true, runValidators: true }
    ).lean();
  },
};

export default Admin;
