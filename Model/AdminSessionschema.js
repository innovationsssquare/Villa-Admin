import mongoose from "mongoose";

const AdminSessionSchema = new mongoose.Schema(
  {
    tokenHash: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    familyId: {
      type: String,
      required: true,
      index: true,
    },
    adminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      required: true,
      index: true,
    },
    authProvider: {
      type: String,
      enum: ["password", "google"],
      default: "password",
    },
    rememberMe: {
      type: Boolean,
      default: true,
    },
    rotatedAt: {
      type: Date,
      default: null,
    },
    graceUntil: {
      type: Date,
      default: null,
    },
    replacedByTokenHash: {
      type: String,
      default: null,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
    revokedReason: {
      type: String,
      default: null,
    },
    lastUsedAt: {
      type: Date,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expireAfterSeconds: 0 },
    },
  },
  { timestamps: true }
);

const AdminSession =
  mongoose.models.AdminSession ||
  mongoose.model("AdminSession", AdminSessionSchema);

export default AdminSession;
