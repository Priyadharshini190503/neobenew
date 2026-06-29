import mongoose from "mongoose";

const financialReportSchema = new mongoose.Schema(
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
    reportDate: String,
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
    collection: "financialReports",
    versionKey: false,
  }
);

const FinancialReportDocument = mongoose.model(
  "FinancialReport",
  financialReportSchema
);

const toFinancialReport = (document) => {
  const report = document.toObject();
  delete report._id;
  return report;
};

const FinancialReport = {
  async findAll() {
    const reports = await FinancialReportDocument.find().lean();
    return reports.map(({ _id, ...report }) => report);
  },

  async findById(id) {
    const report = await FinancialReportDocument.findOne({ id });
    return report ? toFinancialReport(report) : null;
  },

  async create(report) {
    const createdReport = await FinancialReportDocument.create(report);
    return toFinancialReport(createdReport);
  },

  async updateById(id, updatedReport) {
    const report = await FinancialReportDocument.findOneAndUpdate(
      { id },
      updatedReport,
      { new: true, runValidators: true }
    );

    return report ? toFinancialReport(report) : null;
  },

  async deleteById(id) {
    await FinancialReportDocument.deleteOne({ id });
  },
};

export default FinancialReport;
