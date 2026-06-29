import mongoose from "mongoose";

const policySchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    url: {
      type: String,
      required: true,
    },
    publicId: String,
    resourceType: String,
    year: {
      type: Number,
      required: true,
    },
    month: {
      type: Number,
      required: true,
    },
    policyDate: String,
    createdAt: {
      type: String,
      required: true,
    },
    updatedAt: {
      type: String,
      required: true,
    },
  },
  {
    collection: "policies",
    versionKey: false,
  }
);

const PolicyDocument = mongoose.model("Policy", policySchema);

const toPolicy = (document) => {
  const policy = document.toObject();
  delete policy._id;
  return policy;
};

const Policy = {
  async findAll() {
    const policies = await PolicyDocument.find().lean();
    return policies.map(({ _id, ...policy }) => policy);
  },

  async findById(id) {
    const policy = await PolicyDocument.findOne({ id });
    return policy ? toPolicy(policy) : null;
  },

  async create(policy) {
    const createdPolicy = await PolicyDocument.create(policy);
    return toPolicy(createdPolicy);
  },

  async updateById(id, updatedPolicy) {
    const policy = await PolicyDocument.findOneAndUpdate(
      { id },
      updatedPolicy,
      { new: true, runValidators: true }
    );

    return policy ? toPolicy(policy) : null;
  },

  async deleteById(id) {
    await PolicyDocument.deleteOne({ id });
  },
};

export default Policy;
