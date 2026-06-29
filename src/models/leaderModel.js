import mongoose from "mongoose";

const imageSchema = new mongoose.Schema(
  {
    url: String,
    publicId: String,
    resourceType: String,
  },
  { _id: false }
);

const achievementSchema = new mongoose.Schema(
  {
    title: String,
    description: String,
  },
  { _id: false }
);

const leaderSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    fullName: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, index: true },
    designation: { type: String, required: true, trim: true },
    companyName: { type: String, required: true, trim: true },
    quote: { type: String, trim: true },
    biography: { type: String, trim: true },
    supportLine: { type: String, trim: true },
    secondQuote: { type: String, trim: true },
    achievements: [achievementSchema],
    images: {
      cardFront: imageSchema,
      cardInner: imageSchema,
      banner: imageSchema,
      quote: imageSchema,
    },
    createdAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
  },
  { collection: "leaders", versionKey: false }
);

const LeaderDocument = mongoose.model("Leader", leaderSchema);

const toLeader = (document) => {
  const leader = document.toObject();
  delete leader._id;
  return leader;
};

const Leader = {
  async findAll() {
    return LeaderDocument.find().sort({ createdAt: -1 }).lean().then((leaders) =>
      leaders.map(({ _id, ...leader }) => leader)
    );
  },

  async findById(id) {
    const leader = await LeaderDocument.findOne({ id });
    return leader ? toLeader(leader) : null;
  },

  async findBySlug(slug) {
    const leader = await LeaderDocument.findOne({ slug });
    return leader ? toLeader(leader) : null;
  },

  async create(leader) {
    const createdLeader = await LeaderDocument.create(leader);
    return toLeader(createdLeader);
  },

  async updateById(id, updatedLeader) {
    const leader = await LeaderDocument.findOneAndUpdate({ id }, updatedLeader, {
      new: true,
      runValidators: true,
    });
    return leader ? toLeader(leader) : null;
  },

  async deleteById(id) {
    await LeaderDocument.deleteOne({ id });
  },
};

export default Leader;
