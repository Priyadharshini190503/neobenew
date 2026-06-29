const getMonthName = (month) =>
  new Date(2026, Number(month) - 1, 1).toLocaleString("en", { month: "long" });

export const normalizePolicy = (policy) => ({
  ...policy,
  year: Number(policy.year),
  month: Number(policy.month),
  monthName: getMonthName(policy.month),
});

const getCreatedTime = (policy) => {
  const time = Date.parse(policy.createdAt || "");
  return Number.isNaN(time) ? 0 : time;
};

export const sortPolicies = (policies) =>
  [...policies].sort(
    (a, b) =>
      getCreatedTime(a) - getCreatedTime(b) ||
      b.year - a.year ||
      b.month - a.month ||
      a.name.localeCompare(b.name)
  );
